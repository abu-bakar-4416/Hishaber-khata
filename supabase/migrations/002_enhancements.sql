-- আল-আমানাহ পরিষদের হিসাব অ্যাপ — Non-Destructive Incremental Migration 002
-- এই স্ক্রিপ্টটি বিদ্যমান ডেটা না মুছে ইনডেক্স, ভ্যালিডেশন, নিরীক্ষক ভূমিকা ও মাস-বন্ধ সুবিধা যোগ করে।
-- ব্যবহার: Supabase Dashboard -> SQL Editor-এ Run করুন।

-- ১. পারফরম্যান্স ইনডেক্স (Foreign keys ও সাধারণ কুয়েরির জন্য)
CREATE INDEX IF NOT EXISTS idx_receipts_member_date
  ON public.receipts (member_id, date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_receipts_year_month
  ON public.receipts (year, month);

CREATE INDEX IF NOT EXISTS idx_expenses_date_created
  ON public.expenses (date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_category
  ON public.expenses (category);

CREATE INDEX IF NOT EXISTS idx_installments_sale_date
  ON public.installments (sale_id, date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan_date
  ON public.loan_repayments (loan_id, date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_qard_loans_member
  ON public.qard_loans (member_id)
  WHERE member_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp
  ON public.audit_log (timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_app_sessions_expires
  ON public.app_sessions (expires_at);

-- ২. নিরীক্ষক (Auditor) ভূমিকা ও মাস-বন্ধ (Month Closing) টেবিল
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS auditor_password_hash TEXT;

UPDATE public.app_settings
SET auditor_password_hash = extensions.crypt('auditor', extensions.gen_salt('bf'))
WHERE id = 1 AND auditor_password_hash IS NULL;

ALTER TABLE public.app_sessions
  DROP CONSTRAINT IF EXISTS app_sessions_role_check;

ALTER TABLE public.app_sessions
  ADD CONSTRAINT app_sessions_role_check CHECK (role IN ('admin', 'auditor', 'member'));

CREATE TABLE IF NOT EXISTS public.closed_months (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL CHECK (year BETWEEN 2025 AND 2040),
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  cash_counted INTEGER NOT NULL DEFAULT 0,
  bank_balance INTEGER NOT NULL DEFAULT 0,
  system_cash INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  closed_by TEXT NOT NULL,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (year, month)
);

ALTER TABLE public.closed_months ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.closed_months FROM anon, authenticated;

-- ৩. আপডেটেড লগইন RPC (admin, auditor, member সমর্থনসহ)
CREATE OR REPLACE FUNCTION public.app_login(p_role TEXT, p_member_id INTEGER, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.app_settings;
  v_member public.members;
  v_digits TEXT;
  v_valid BOOLEAN := FALSE;
  v_token TEXT;
  v_label TEXT;
BEGIN
  DELETE FROM public.app_sessions WHERE expires_at <= NOW();

  IF p_role = 'admin' THEN
    SELECT * INTO v_settings FROM public.app_settings WHERE id = 1;
    IF v_settings.admin_password_hash = extensions.crypt(TRIM(p_password), v_settings.admin_password_hash) THEN
      v_token := encode(extensions.gen_random_bytes(24), 'hex');
      v_label := 'অ্যাডমিন (ক্যাশিয়ার)';
      INSERT INTO public.app_sessions (token, role, member_id, label)
      VALUES (v_token, 'admin', NULL, v_label);
      RETURN jsonb_build_object(
        'ok', TRUE,
        'token', v_token,
        'session', jsonb_build_object('role', 'admin', 'label', v_label)
      );
    ELSE
      RETURN jsonb_build_object('ok', FALSE, 'error', 'অ্যাডমিন পাসওয়ার্ড সঠিক নয়।');
    END IF;
  END IF;

  IF p_role = 'auditor' THEN
    SELECT * INTO v_settings FROM public.app_settings WHERE id = 1;
    IF v_settings.auditor_password_hash IS NOT NULL
      AND v_settings.auditor_password_hash = extensions.crypt(TRIM(p_password), v_settings.auditor_password_hash) THEN
      v_token := encode(extensions.gen_random_bytes(24), 'hex');
      v_label := 'নিরীক্ষক';
      INSERT INTO public.app_sessions (token, role, member_id, label)
      VALUES (v_token, 'auditor', NULL, v_label);
      RETURN jsonb_build_object(
        'ok', TRUE,
        'token', v_token,
        'session', jsonb_build_object('role', 'auditor', 'label', v_label)
      );
    ELSE
      RETURN jsonb_build_object('ok', FALSE, 'error', 'নিরীক্ষক পাসওয়ার্ড সঠিক নয়।');
    END IF;
  END IF;

  SELECT * INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'সদস্য নম্বর খুঁজে পাওয়া যায়নি।');
  END IF;

  v_digits := regexp_replace(COALESCE(v_member.phone, ''), '\D', '', 'g');
  IF length(v_digits) >= 11 THEN
    v_valid := (TRIM(p_password) = right(v_digits, 4));
  ELSE
    v_valid := (
      TRIM(p_password) = ('00' || v_member.id::TEXT)
      OR TRIM(p_password) = ('00' || lpad(v_member.id::TEXT, 2, '0'))
    );
  END IF;

  IF NOT v_valid THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'পাসওয়ার্ড মেলেনি। নম্বর থাকলে শেষ ৪ ডিজিট, নম্বর না থাকলে 00 + সদস্য নম্বর দিন।');
  END IF;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  v_label := v_member.name || ' (সদস্য #' || v_member.id::TEXT || ')';
  INSERT INTO public.app_sessions (token, role, member_id, label)
  VALUES (v_token, 'member', v_member.id, v_label);

  RETURN jsonb_build_object(
    'ok', TRUE,
    'token', v_token,
    'session', jsonb_build_object('role', 'member', 'memberId', v_member.id, 'label', v_label)
  );
END;
$$;

-- ৪. আপডেটেড get_app_data (closedMonths সহ এবং auditor-এর জন্য পঠনযোগ্য অডিট ভিউ)
CREATE OR REPLACE FUNCTION public.get_app_data(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_settings public.app_settings;
  v_opening public.opening_balance;
  v_members JSONB;
  v_receipts JSONB;
  v_expenses JSONB;
  v_sales JSONB;
  v_loans JSONB;
  v_audit JSONB;
  v_closed JSONB;
  v_band_stats JSONB;
  v_is_privileged BOOLEAN;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'unauthorized', TRUE);
  END IF;

  v_is_privileged := (v_sess.role IN ('admin', 'auditor'));

  SELECT * INTO v_settings FROM public.app_settings WHERE id = 1;
  SELECT * INTO v_opening FROM public.opening_balance WHERE id = 1;

  SELECT jsonb_build_object(
    'total', COUNT(*),
    'b0', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) = 0),
    'b17', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) BETWEEN 1 AND 7),
    'b812', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) >= 8)
  ) INTO v_band_stats
  FROM public.members;

  IF v_is_privileged THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', m.id,
      'name', m.name,
      'phone', CASE WHEN v_sess.role = 'admin' THEN m.phone ELSE '' END,
      'address', CASE WHEN v_sess.role = 'admin' THEN m.address ELSE '' END,
      'shares', m.shares,
      'paidMonths2026', to_jsonb(m.paid_months_2026),
      'paidMonths2027', to_jsonb(m.paid_months_2027),
      'admissionPaid', m.admission_paid,
      'openingSavings', m.opening_savings,
      'openingWelfare', m.opening_welfare,
      'note', m.note
    ) ORDER BY m.id), '[]'::jsonb) INTO v_members FROM public.members m;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'date', r.date,
      'memberId', r.member_id,
      'bookNo', r.book_no,
      'receiptNo', r.receipt_no,
      'year', r.year,
      'month', r.month,
      'admissionAmount', r.admission_amount,
      'savingsAmount', r.savings_amount,
      'welfareAmount', r.welfare_amount,
      'note', r.note,
      'isAdjustment', r.is_adjustment,
      'adjustsId', r.adjusts_id,
      'createdAt', r.created_at
    ) ORDER BY r.date DESC, r.created_at DESC), '[]'::jsonb) INTO v_receipts FROM public.receipts r;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', e.id,
      'date', e.date,
      'category', e.category,
      'welfareSubcategory', e.welfare_subcategory,
      'beneficiaryName', CASE WHEN v_sess.role = 'admin' THEN e.beneficiary_name ELSE NULL END,
      'amount', e.amount,
      'reason', e.reason,
      'voucherRef', e.voucher_ref,
      'voucherImageDataUrl', e.voucher_image_data_url,
      'isAdjustment', e.is_adjustment,
      'adjustsId', e.adjusts_id,
      'createdAt', e.created_at
    ) ORDER BY e.date DESC, e.created_at DESC), '[]'::jsonb) INTO v_expenses FROM public.expenses e;
  ELSE
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', m.id,
      'name', m.name,
      'phone', m.phone,
      'address', m.address,
      'shares', m.shares,
      'paidMonths2026', to_jsonb(m.paid_months_2026),
      'paidMonths2027', to_jsonb(m.paid_months_2027),
      'admissionPaid', m.admission_paid,
      'openingSavings', m.opening_savings,
      'openingWelfare', m.opening_welfare,
      'note', ''
    )), '[]'::jsonb) INTO v_members FROM public.members m WHERE m.id = v_sess.member_id;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'date', r.date,
      'memberId', CASE WHEN r.member_id = v_sess.member_id THEN r.member_id ELSE 0 END,
      'bookNo', CASE WHEN r.member_id = v_sess.member_id THEN r.book_no ELSE '' END,
      'receiptNo', CASE WHEN r.member_id = v_sess.member_id THEN r.receipt_no ELSE '' END,
      'year', r.year,
      'month', CASE WHEN r.member_id = v_sess.member_id THEN r.month ELSE 0 END,
      'admissionAmount', r.admission_amount,
      'savingsAmount', r.savings_amount,
      'welfareAmount', r.welfare_amount,
      'note', CASE WHEN r.member_id = v_sess.member_id THEN r.note ELSE '' END,
      'isAdjustment', r.is_adjustment,
      'createdAt', r.created_at
    ) ORDER BY r.date DESC, r.created_at DESC), '[]'::jsonb) INTO v_receipts FROM public.receipts r;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', e.id,
      'date', e.date,
      'category', e.category,
      'welfareSubcategory', e.welfare_subcategory,
      'beneficiaryName', NULL,
      'amount', e.amount,
      'reason', e.reason,
      'voucherRef', NULL,
      'voucherImageDataUrl', NULL,
      'isAdjustment', e.is_adjustment,
      'createdAt', e.created_at
    ) ORDER BY e.date DESC, e.created_at DESC), '[]'::jsonb) INTO v_expenses FROM public.expenses e;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'date', s.date,
    'title', s.title,
    'buyerName', CASE WHEN v_is_privileged OR s.id = 'sale-opening-1' THEN s.buyer_name ELSE 'ক্রেতা (গোপনীয়)' END,
    'buyerPhone', CASE WHEN v_sess.role = 'admin' THEN s.buyer_phone ELSE NULL END,
    'costPrice', s.cost_price,
    'salePrice', s.sale_price,
    'totalInstallments', s.total_installments,
    'dueDate', s.due_date,
    'note', s.note,
    'installments', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id,
        'saleId', i.sale_id,
        'date', i.date,
        'amount', i.amount,
        'note', i.note
      ) ORDER BY i.date DESC, i.created_at DESC)
      FROM public.installments i WHERE i.sale_id = s.id
    ), '[]'::jsonb)
  ) ORDER BY s.date DESC, s.created_at DESC), '[]'::jsonb) INTO v_sales FROM public.business_sales s;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'date', l.date,
    'borrowerName', CASE WHEN v_is_privileged OR l.id = 'loan-opening-1' THEN l.borrower_name ELSE 'প্রাপক (গোপনীয়)' END,
    'memberId', CASE WHEN v_is_privileged THEN l.member_id ELSE NULL END,
    'principal', l.principal,
    'expectedReturnDate', l.expected_return_date,
    'reason', l.reason,
    'repayments', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', rp.id,
        'date', rp.date,
        'amount', rp.amount,
        'note', rp.note
      ) ORDER BY rp.date DESC, rp.created_at DESC)
      FROM public.loan_repayments rp WHERE rp.loan_id = l.id
    ), '[]'::jsonb)
  ) ORDER BY l.date DESC, l.created_at DESC), '[]'::jsonb) INTO v_loans FROM public.qard_loans l;

  IF v_is_privileged THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'timestamp', a.timestamp,
      'actor', a.actor,
      'action', a.action,
      'details', a.details
    ) ORDER BY a.timestamp DESC), '[]'::jsonb) INTO v_audit
    FROM (SELECT * FROM public.audit_log ORDER BY timestamp DESC LIMIT 150) a;
  ELSE
    v_audit := '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', cm.id,
    'year', cm.year,
    'month', cm.month,
    'cashCounted', cm.cash_counted,
    'bankBalance', cm.bank_balance,
    'systemCash', cm.system_cash,
    'note', cm.note,
    'closedBy', cm.closed_by,
    'closedAt', cm.closed_at
  ) ORDER BY cm.year DESC, cm.month DESC), '[]'::jsonb) INTO v_closed FROM public.closed_months cm;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'memberBandStats', v_band_stats,
    'data', jsonb_build_object(
      'settings', jsonb_build_object(
        'organizationName', v_settings.organization_name,
        'shareMonthlyAmount', v_settings.share_monthly_amount,
        'welfareMonthlyAmount', v_settings.welfare_monthly_amount,
        'adminPassword', ''
      ),
      'opening', jsonb_build_object(
        'asOfDate', v_opening.as_of_date,
        'admissionTotal', v_opening.admission_total,
        'combinedSavingsAndWelfare', v_opening.combined_savings_and_welfare,
        'openingSavingsSplit', v_opening.opening_savings_split,
        'openingWelfareSplit', v_opening.opening_welfare_split,
        'businessInvestment', v_opening.business_investment,
        'qardHasanahOutstanding', v_opening.qard_hasanah_outstanding,
        'welfareExpense', v_opening.welfare_expense,
        'miscExpense', v_opening.misc_expense
      ),
      'members', v_members,
      'receipts', v_receipts,
      'expenses', v_expenses,
      'sales', v_sales,
      'loans', v_loans,
      'auditLog', v_audit,
      'closedMonths', v_closed
    )
  );
END;
$$;

-- ৫. কঠোর সার্ভার-সাইড ভ্যালিডেশনসহ জমা ও খরচ RPC
CREATE OR REPLACE FUNCTION public.admin_add_receipt(
  p_token TEXT,
  p_entry JSONB,
  p_mark_month_paid BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_id TEXT;
  v_member public.members;
  v_member_id INTEGER;
  v_year INTEGER;
  v_month INTEGER;
  v_receipt_no TEXT;
  v_is_adj BOOLEAN;
  v_adm INTEGER;
  v_sav INTEGER;
  v_wel INTEGER;
  v_total INTEGER;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_member_id := (p_entry->>'memberId')::INTEGER;
  v_year := (p_entry->>'year')::INTEGER;
  v_month := (p_entry->>'month')::INTEGER;
  v_receipt_no := TRIM(COALESCE(p_entry->>'receiptNo', ''));
  v_is_adj := COALESCE((p_entry->>'isAdjustment')::BOOLEAN, FALSE);
  v_adm := COALESCE((p_entry->>'admissionAmount')::INTEGER, 0);
  v_sav := COALESCE((p_entry->>'savingsAmount')::INTEGER, 0);
  v_wel := COALESCE((p_entry->>'welfareAmount')::INTEGER, 0);
  v_total := v_adm + v_sav + v_wel;

  SELECT * INTO v_member FROM public.members WHERE id = v_member_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'সদস্য খুঁজে পাওয়া যায়নি।');
  END IF;

  IF NOT v_is_adj THEN
    IF v_receipt_no = '' THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'রশিদ নম্বর লেখা আবশ্যক।');
    END IF;
    IF v_adm < 0 OR v_sav < 0 OR v_wel < 0 OR v_total <= 0 THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'জমার পরিমাণ ধনাত্মক হতে হবে।');
    END IF;
    IF v_year = 2027 AND COALESCE(array_length(v_member.paid_months_2026, 1), 0) < 12 THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', '২০২৬ সালের ১২ মাস পরিশোধ না হলে ২০২৭ সালের সঞ্চয় নেওয়া যাবে না।');
    END IF;
    IF v_month BETWEEN 1 AND 12 AND EXISTS (
      SELECT 1 FROM public.closed_months WHERE year = v_year AND month = v_month
    ) THEN
      RETURN jsonb_build_object('ok', FALSE, 'error', 'এই মাস নিরীক্ষক কর্তৃক বন্ধ করা হয়েছে; শুধু সংশোধনী এন্ট্রি দেওয়া যাবে।');
    END IF;
  ELSIF TRIM(COALESCE(p_entry->>'note', '')) = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'সংশোধনী এন্ট্রির জন্য কারণ লেখা আবশ্যক।');
  END IF;

  v_id := 'rcpt-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);

  INSERT INTO public.receipts (
    id, date, member_id, book_no, receipt_no, year, month,
    admission_amount, savings_amount, welfare_amount, note, is_adjustment, adjusts_id
  ) VALUES (
    v_id,
    p_entry->>'date',
    v_member_id,
    TRIM(COALESCE(p_entry->>'bookNo', '')),
    v_receipt_no,
    v_year,
    v_month,
    v_adm,
    v_sav,
    v_wel,
    TRIM(COALESCE(p_entry->>'note', '')),
    v_is_adj,
    p_entry->>'adjustsId'
  );

  IF p_mark_month_paid AND v_month BETWEEN 1 AND 12 THEN
    IF v_year = 2026 THEN
      UPDATE public.members
      SET paid_months_2026 = ARRAY(SELECT DISTINCT unnest(paid_months_2026 || ARRAY[v_month]) ORDER BY 1)
      WHERE id = v_member_id;
    ELSIF v_year = 2027 THEN
      UPDATE public.members
      SET paid_months_2027 = ARRAY(SELECT DISTINCT unnest(paid_months_2027 || ARRAY[v_month]) ORDER BY 1)
      WHERE id = v_member_id;
    END IF;
  END IF;

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    CASE WHEN v_is_adj THEN 'জমা সংশোধনী' ELSE 'নতুন জমা' END,
    'সদস্য #' || v_member_id || ', রশিদ #' || COALESCE(NULLIF(v_receipt_no, ''), 'নেই') || ', মোট ৳' || v_total
  );

  RETURN jsonb_build_object('ok', TRUE, 'id', v_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'রশিদ নম্বর "' || v_receipt_no || '" আগে থেকেই ব্যবহৃত হয়েছে।');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_expense(p_token TEXT, p_entry JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_id TEXT;
  v_cat TEXT;
  v_amount INTEGER;
  v_reason TEXT;
  v_is_adj BOOLEAN;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_cat := p_entry->>'category';
  v_amount := (p_entry->>'amount')::INTEGER;
  v_reason := TRIM(COALESCE(p_entry->>'reason', ''));
  v_is_adj := COALESCE((p_entry->>'isAdjustment')::BOOLEAN, FALSE);

  IF v_cat NOT IN ('welfare', 'misc', 'lottery') THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অবৈধ খরচের খাত।');
  END IF;
  IF v_reason = '' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'খরচের কারণ লেখা আবশ্যক।');
  END IF;
  IF NOT v_is_adj AND (v_amount IS NULL OR v_amount <= 0) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'খরচের পরিমাণ ধনাত্মক হতে হবে।');
  END IF;
  IF NOT v_is_adj AND v_cat = 'lottery' AND v_amount > 500 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'নিয়ম অনুযায়ী লটারি পুরস্কার সর্বোচ্চ ৳৫০০ হতে পারে।');
  END IF;

  v_id := 'exp-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.expenses (
    id, date, category, welfare_subcategory, beneficiary_name,
    amount, reason, voucher_ref, voucher_image_data_url, is_adjustment, adjusts_id
  ) VALUES (
    v_id,
    p_entry->>'date',
    v_cat,
    p_entry->>'welfareSubcategory',
    p_entry->>'beneficiaryName',
    v_amount,
    v_reason,
    p_entry->>'voucherRef',
    p_entry->>'voucherImageDataUrl',
    v_is_adj,
    p_entry->>'adjustsId'
  );

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    CASE WHEN v_is_adj THEN 'খরচ সংশোধনী' ELSE 'নতুন খরচ' END,
    v_cat || ': ৳' || v_amount || ' — ' || v_reason
  );

  RETURN jsonb_build_object('ok', TRUE, 'id', v_id);
END;
$$;

-- ৬. নিরাপদ পাসওয়ার্ড আপডেট (বর্তমান পাসওয়ার্ড যাচাইসহ)
CREATE OR REPLACE FUNCTION public.admin_update_password_v2(
  p_token TEXT,
  p_current_password TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_settings public.app_settings;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  IF length(TRIM(COALESCE(p_new_password, ''))) < 4 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
  END IF;

  SELECT * INTO v_settings FROM public.app_settings WHERE id = 1;
  IF v_settings.admin_password_hash <> extensions.crypt(TRIM(COALESCE(p_current_password, '')), v_settings.admin_password_hash) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'বর্তমান পাসওয়ার্ড সঠিক নয়।');
  END IF;

  UPDATE public.app_settings
  SET admin_password_hash = extensions.crypt(TRIM(p_new_password), extensions.gen_salt('bf'))
  WHERE id = 1;

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'অ্যাডমিন পাসওয়ার্ড পরিবর্তন',
    'অ্যাডমিন পাসওয়ার্ড নিরাপদভাবে আপডেট করা হয়েছে।'
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

-- ৭. মাস বন্ধ (নিরীক্ষক বা অ্যাডমিন)
CREATE OR REPLACE FUNCTION public.auditor_close_month(
  p_token TEXT,
  p_year INTEGER,
  p_month INTEGER,
  p_cash_counted INTEGER,
  p_bank_balance INTEGER,
  p_system_cash INTEGER,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_id TEXT;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role NOT IN ('admin', 'auditor') THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  IF p_year NOT BETWEEN 2025 AND 2040 OR p_month NOT BETWEEN 1 AND 12 THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'সঠিক বছর ও মাস দিন।');
  END IF;

  v_id := 'close-' || p_year::TEXT || '-' || lpad(p_month::TEXT, 2, '0');

  INSERT INTO public.closed_months (
    id, year, month, cash_counted, bank_balance, system_cash, note, closed_by
  ) VALUES (
    v_id, p_year, p_month, p_cash_counted, p_bank_balance, p_system_cash,
    TRIM(COALESCE(p_note, '')), v_sess.label
  )
  ON CONFLICT (year, month) DO UPDATE SET
    cash_counted = EXCLUDED.cash_counted,
    bank_balance = EXCLUDED.bank_balance,
    system_cash = EXCLUDED.system_cash,
    note = EXCLUDED.note,
    closed_by = EXCLUDED.closed_by,
    closed_at = NOW();

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'মাস বন্ধ ও নিরীক্ষা',
    p_year || '-' || lpad(p_month::TEXT, 2, '0') || ' • হাতে: ৳' || p_cash_counted || ', ব্যাংক: ৳' || p_bank_balance
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

GRANT EXECUTE ON FUNCTION
  public.admin_update_password_v2(TEXT, TEXT, TEXT),
  public.auditor_close_month(TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, TEXT)
TO anon, authenticated;
