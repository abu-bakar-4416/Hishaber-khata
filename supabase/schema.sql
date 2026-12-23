-- আল-আমানাহ পরিষদের হিসাব অ্যাপ — Supabase PostgreSQL Schema & Seed
-- ব্যবহার: Supabase Dashboard -> SQL Editor-এ পুরো ফাইলটি পেস্ট করে Run করুন।

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ১. সেটিংস
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  organization_name TEXT NOT NULL DEFAULT 'আল-আমানাহ পরিষদ',
  share_monthly_amount INTEGER NOT NULL DEFAULT 500,
  welfare_monthly_amount INTEGER NOT NULL DEFAULT 20,
  admin_password_hash TEXT NOT NULL
);

-- ২. প্রারম্ভিক হিসাব (২০ নভেম্বর ২০২৬)
CREATE TABLE IF NOT EXISTS public.opening_balance (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  as_of_date TEXT NOT NULL DEFAULT '2026-11-20',
  admission_total INTEGER NOT NULL DEFAULT 18000,
  combined_savings_and_welfare INTEGER NOT NULL DEFAULT 658740,
  opening_savings_split INTEGER NOT NULL DEFAULT 0,
  opening_welfare_split INTEGER NOT NULL DEFAULT 0,
  business_investment INTEGER NOT NULL DEFAULT 487625,
  qard_hasanah_outstanding INTEGER NOT NULL DEFAULT 26840,
  welfare_expense INTEGER NOT NULL DEFAULT 5000,
  misc_expense INTEGER NOT NULL DEFAULT 3850
);

-- ৩. সদস্য তালিকা
CREATE TABLE IF NOT EXISTS public.members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  shares INTEGER NOT NULL DEFAULT 1 CHECK (shares >= 1),
  paid_months_2026 INTEGER[] NOT NULL DEFAULT '{}',
  paid_months_2027 INTEGER[] NOT NULL DEFAULT '{}',
  admission_paid INTEGER NOT NULL DEFAULT 200,
  opening_savings INTEGER NOT NULL DEFAULT 0,
  opening_welfare INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT ''
);

-- ৪. জমার রশিদ (অপরিবর্তনীয় লেজার)
CREATE TABLE IF NOT EXISTS public.receipts (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  member_id INTEGER NOT NULL REFERENCES public.members(id),
  book_no TEXT NOT NULL DEFAULT '',
  receipt_no TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  admission_amount INTEGER NOT NULL DEFAULT 0,
  savings_amount INTEGER NOT NULL DEFAULT 0,
  welfare_amount INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  is_adjustment BOOLEAN NOT NULL DEFAULT FALSE,
  adjusts_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_unique_no
  ON public.receipts (LOWER(TRIM(receipt_no)))
  WHERE NOT is_adjustment AND TRIM(receipt_no) <> '';

-- ৫. খরচ (কল্যাণ, আনুষঙ্গিক, লটারি)
CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('welfare', 'misc', 'lottery')),
  welfare_subcategory TEXT,
  beneficiary_name TEXT,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  voucher_ref TEXT,
  voucher_image_data_url TEXT,
  is_adjustment BOOLEAN NOT NULL DEFAULT FALSE,
  adjusts_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ৬. বই মুরাবাহা ব্যবসা
CREATE TABLE IF NOT EXISTS public.business_sales (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  buyer_phone TEXT,
  cost_price INTEGER NOT NULL DEFAULT 0,
  sale_price INTEGER NOT NULL DEFAULT 0,
  total_installments INTEGER NOT NULL DEFAULT 1,
  due_date TEXT NOT NULL DEFAULT '2027-12-31',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.installments (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES public.business_sales(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount INTEGER NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ৭. কর্জে হাসানাহ
CREATE TABLE IF NOT EXISTS public.qard_loans (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  borrower_name TEXT NOT NULL,
  member_id INTEGER,
  principal INTEGER NOT NULL,
  expected_return_date TEXT,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.loan_repayments (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL REFERENCES public.qard_loans(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount INTEGER NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ৮. অডিট লগ
CREATE TABLE IF NOT EXISTS public.audit_log (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL
);

-- ৯. অ্যাপ সেশন (সদস্য নম্বর+পিন ও অ্যাডমিন অথেনটিকেশন)
CREATE TABLE IF NOT EXISTS public.app_sessions (
  token TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  member_id INTEGER,
  label TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);

-- সরাসরি REST অ্যাক্সেস বন্ধ করে সবকিছু RPC-এর মাধ্যমে সুরক্ষিত করা
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opening_balance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qard_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.app_settings, public.opening_balance, public.members, public.receipts,
  public.expenses, public.business_sales, public.installments, public.qard_loans,
  public.loan_repayments, public.audit_log, public.app_sessions FROM anon, authenticated;

-- সহায়ক: সেশন যাচাই
CREATE OR REPLACE FUNCTION public._get_session(p_token TEXT)
RETURNS public.app_sessions
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT * FROM public.app_sessions
  WHERE token = p_token AND expires_at > NOW()
  LIMIT 1;
$$;

-- লগইন RPC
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
      v_label := 'অ্যাডমিন';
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

CREATE OR REPLACE FUNCTION public.app_logout(p_token TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.app_sessions WHERE token = p_token;
END;
$$;

-- ডেটা লোড RPC (ভূমিকা অনুযায়ী গোপনীয়তা রক্ষা করে)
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
  v_band_stats JSONB;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'unauthorized', TRUE);
  END IF;

  SELECT * INTO v_settings FROM public.app_settings WHERE id = 1;
  SELECT * INTO v_opening FROM public.opening_balance WHERE id = 1;

  SELECT jsonb_build_object(
    'total', COUNT(*),
    'b0', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) = 0),
    'b17', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) BETWEEN 1 AND 7),
    'b812', COUNT(*) FILTER (WHERE COALESCE(array_length(paid_months_2026, 1), 0) >= 8)
  ) INTO v_band_stats
  FROM public.members;

  IF v_sess.role = 'admin' THEN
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
      'beneficiaryName', e.beneficiary_name,
      'amount', e.amount,
      'reason', e.reason,
      'voucherRef', e.voucher_ref,
      'voucherImageDataUrl', e.voucher_image_data_url,
      'isAdjustment', e.is_adjustment,
      'adjustsId', e.adjusts_id,
      'createdAt', e.created_at
    ) ORDER BY e.date DESC, e.created_at DESC), '[]'::jsonb) INTO v_expenses FROM public.expenses e;
  ELSE
    -- সদস্য: শুধু নিজের প্রোফাইল ও নিজের রশিদ; অন্যদের রশিদের শুধু সমষ্টির অঙ্ক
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
    'buyerName', CASE WHEN v_sess.role = 'admin' OR s.id = 'sale-opening-1' THEN s.buyer_name ELSE 'ক্রেতা (গোপনীয়)' END,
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
    'borrowerName', CASE WHEN v_sess.role = 'admin' OR l.id = 'loan-opening-1' THEN l.borrower_name ELSE 'প্রাপক (গোপনীয়)' END,
    'memberId', CASE WHEN v_sess.role = 'admin' THEN l.member_id ELSE NULL END,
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

  IF v_sess.role = 'admin' THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'timestamp', a.timestamp,
      'actor', a.actor,
      'action', a.action,
      'details', a.details
    ) ORDER BY a.timestamp DESC), '[]'::jsonb) INTO v_audit
    FROM (SELECT * FROM public.audit_log ORDER BY timestamp DESC LIMIT 100) a;
  ELSE
    v_audit := '[]'::jsonb;
  END IF;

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
      'auditLog', v_audit
    )
  );
END;
$$;

-- অ্যাডমিন: জমা যোগ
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
  v_member_id INTEGER;
  v_year INTEGER;
  v_month INTEGER;
  v_receipt_no TEXT;
  v_is_adj BOOLEAN;
  v_total INTEGER;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'rcpt-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  v_member_id := (p_entry->>'memberId')::INTEGER;
  v_year := (p_entry->>'year')::INTEGER;
  v_month := (p_entry->>'month')::INTEGER;
  v_receipt_no := TRIM(COALESCE(p_entry->>'receiptNo', ''));
  v_is_adj := COALESCE((p_entry->>'isAdjustment')::BOOLEAN, FALSE);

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
    COALESCE((p_entry->>'admissionAmount')::INTEGER, 0),
    COALESCE((p_entry->>'savingsAmount')::INTEGER, 0),
    COALESCE((p_entry->>'welfareAmount')::INTEGER, 0),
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

  v_total := COALESCE((p_entry->>'admissionAmount')::INTEGER, 0)
    + COALESCE((p_entry->>'savingsAmount')::INTEGER, 0)
    + COALESCE((p_entry->>'welfareAmount')::INTEGER, 0);

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    CASE WHEN v_is_adj THEN 'জমা সংশোধনী' ELSE 'নতুন জমা' END,
    'সদস্য #' || v_member_id || ', রশিদ #' || COALESCE(NULLIF(v_receipt_no, ''), 'নেই') || ', মোট ৳' || v_total
  );

  RETURN jsonb_build_object('ok', TRUE);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'রশিদ নম্বর "' || v_receipt_no || '" আগে থেকেই ব্যবহৃত হয়েছে।');
END;
$$;

-- অ্যাডমিন: খরচ যোগ
CREATE OR REPLACE FUNCTION public.admin_add_expense(p_token TEXT, p_entry JSONB)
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
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'exp-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.expenses (
    id, date, category, welfare_subcategory, beneficiary_name,
    amount, reason, voucher_ref, voucher_image_data_url, is_adjustment
  ) VALUES (
    v_id,
    p_entry->>'date',
    p_entry->>'category',
    p_entry->>'welfareSubcategory',
    p_entry->>'beneficiaryName',
    (p_entry->>'amount')::INTEGER,
    p_entry->>'reason',
    p_entry->>'voucherRef',
    p_entry->>'voucherImageDataUrl',
    COALESCE((p_entry->>'isAdjustment')::BOOLEAN, FALSE)
  );

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'নতুন খরচ',
    (p_entry->>'category') || ': ৳' || (p_entry->>'amount') || ' — ' || (p_entry->>'reason')
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

-- অ্যাডমিন: সদস্য আপডেট/যোগ
CREATE OR REPLACE FUNCTION public.admin_upsert_member(p_token TEXT, p_member JSONB, p_is_create BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
  v_id INTEGER;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  IF p_is_create THEN
    SELECT COALESCE(MAX(id), 0) + 1 INTO v_id FROM public.members;
  ELSE
    v_id := (p_member->>'id')::INTEGER;
  END IF;

  INSERT INTO public.members (
    id, name, phone, address, shares, paid_months_2026, paid_months_2027,
    admission_paid, opening_savings, opening_welfare, note
  ) VALUES (
    v_id,
    TRIM(p_member->>'name'),
    TRIM(COALESCE(p_member->>'phone', '')),
    TRIM(COALESCE(p_member->>'address', '')),
    GREATEST(1, COALESCE((p_member->>'shares')::INTEGER, 1)),
    COALESCE((SELECT array_agg(x::INTEGER) FROM jsonb_array_elements_text(p_member->'paidMonths2026') x), '{}'),
    COALESCE((SELECT array_agg(x::INTEGER) FROM jsonb_array_elements_text(p_member->'paidMonths2027') x), '{}'),
    COALESCE((p_member->>'admissionPaid')::INTEGER, 0),
    COALESCE((p_member->>'openingSavings')::INTEGER, 0),
    COALESCE((p_member->>'openingWelfare')::INTEGER, 0),
    TRIM(COALESCE(p_member->>'note', ''))
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    phone = EXCLUDED.phone,
    address = EXCLUDED.address,
    shares = EXCLUDED.shares,
    paid_months_2026 = EXCLUDED.paid_months_2026,
    paid_months_2027 = EXCLUDED.paid_months_2027,
    admission_paid = EXCLUDED.admission_paid,
    opening_savings = EXCLUDED.opening_savings,
    opening_welfare = EXCLUDED.opening_welfare,
    note = EXCLUDED.note;

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    CASE WHEN p_is_create THEN 'নতুন সদস্য যুক্ত' ELSE 'সদস্য তথ্য হালনাগাদ' END,
    'সদস্য #' || v_id || ' (' || TRIM(p_member->>'name') || ')'
  );

  RETURN jsonb_build_object('ok', TRUE, 'id', v_id);
END;
$$;

-- অ্যাডমিন: ব্যবসা বিক্রি ও কিস্তি
CREATE OR REPLACE FUNCTION public.admin_add_sale(p_token TEXT, p_sale JSONB)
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
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'sale-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.business_sales (id, date, title, buyer_name, buyer_phone, cost_price, sale_price, total_installments, due_date, note)
  VALUES (
    v_id,
    p_sale->>'date',
    p_sale->>'title',
    p_sale->>'buyerName',
    p_sale->>'buyerPhone',
    COALESCE((p_sale->>'costPrice')::INTEGER, 0),
    COALESCE((p_sale->>'salePrice')::INTEGER, 0),
    COALESCE((p_sale->>'totalInstallments')::INTEGER, 1),
    COALESCE(p_sale->>'dueDate', '2027-12-31'),
    p_sale->>'note'
  );

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'নতুন বই মুরাবাহা বিক্রি',
    (p_sale->>'title') || ' (' || (p_sale->>'buyerName') || ') — ৳' || (p_sale->>'salePrice')
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_installment(p_token TEXT, p_sale_id TEXT, p_inst JSONB)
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
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'inst-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.installments (id, sale_id, date, amount, note)
  VALUES (v_id, p_sale_id, p_inst->>'date', (p_inst->>'amount')::INTEGER, p_inst->>'note');

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'ব্যবসার কিস্তি আদায়',
    'চালান ' || p_sale_id || ' — ৳' || (p_inst->>'amount')
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

-- অ্যাডমিন: কর্জে হাসানাহ ও ফেরত
CREATE OR REPLACE FUNCTION public.admin_add_loan(p_token TEXT, p_loan JSONB)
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
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'loan-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.qard_loans (id, date, borrower_name, member_id, principal, expected_return_date, reason)
  VALUES (
    v_id,
    p_loan->>'date',
    p_loan->>'borrowerName',
    (p_loan->>'memberId')::INTEGER,
    (p_loan->>'principal')::INTEGER,
    p_loan->>'expectedReturnDate',
    p_loan->>'reason'
  );

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'নতুন কর্জে হাসানাহ',
    (p_loan->>'borrowerName') || ' — ৳' || (p_loan->>'principal')
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_loan_repayment(p_token TEXT, p_loan_id TEXT, p_rep JSONB)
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
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  v_id := 'rep-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5);
  INSERT INTO public.loan_repayments (id, loan_id, date, amount, note)
  VALUES (v_id, p_loan_id, p_rep->>'date', (p_rep->>'amount')::INTEGER, p_rep->>'note');

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'কর্জে হাসানাহ ফেরত',
    'ঋণ ' || p_loan_id || ' — ৳' || (p_rep->>'amount')
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

-- অ্যাডমিন: প্রারম্ভিক সঞ্চয় ও কল্যাণ বিভাজন এবং পাসওয়ার্ড পরিবর্তন
CREATE OR REPLACE FUNCTION public.admin_update_opening_split(p_token TEXT, p_savings INTEGER, p_welfare INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  UPDATE public.opening_balance
  SET opening_savings_split = p_savings, opening_welfare_split = p_welfare
  WHERE id = 1;

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'প্রারম্ভিক সঞ্চয় ও কল্যাণ বিভাজন',
    'সঞ্চয় ৳' || p_savings || ', কল্যাণ ৳' || p_welfare
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_password(p_token TEXT, p_new_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sess public.app_sessions;
BEGIN
  v_sess := public._get_session(p_token);
  IF v_sess.token IS NULL OR v_sess.role <> 'admin' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'অনুমতি নেই।');
  END IF;

  UPDATE public.app_settings
  SET admin_password_hash = extensions.crypt(TRIM(p_new_password), extensions.gen_salt('bf'))
  WHERE id = 1;

  INSERT INTO public.audit_log (id, actor, action, details)
  VALUES (
    'audit-' || extract(epoch from now())::bigint::text || '-' || substr(md5(random()::text), 1, 5),
    v_sess.label,
    'অ্যাডমিন পাসওয়ার্ড পরিবর্তন',
    'অ্যাডমিন পাসওয়ার্ড আপডেট করা হয়েছে।'
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

GRANT EXECUTE ON FUNCTION
  public.app_login(TEXT, INTEGER, TEXT),
  public.app_logout(TEXT),
  public.get_app_data(TEXT),
  public.admin_add_receipt(TEXT, JSONB, BOOLEAN),
  public.admin_add_expense(TEXT, JSONB),
  public.admin_upsert_member(TEXT, JSONB, BOOLEAN),
  public.admin_add_sale(TEXT, JSONB),
  public.admin_add_installment(TEXT, TEXT, JSONB),
  public.admin_add_loan(TEXT, JSONB),
  public.admin_add_loan_repayment(TEXT, TEXT, JSONB),
  public.admin_update_opening_split(TEXT, INTEGER, INTEGER),
  public.admin_update_password(TEXT, TEXT)
TO anon, authenticated;

-- =====================================================================
-- প্রারম্ভিক ডেটা (Seed Data: ২০ নভেম্বর ২০২৬ মিটিং অনুযায়ী)
-- =====================================================================

INSERT INTO public.app_settings (id, organization_name, share_monthly_amount, welfare_monthly_amount, admin_password_hash)
VALUES (1, 'আল-আমানাহ পরিষদ', 500, 20, extensions.crypt('admin', extensions.gen_salt('bf')))
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.opening_balance (
  id, as_of_date, admission_total, combined_savings_and_welfare,
  opening_savings_split, opening_welfare_split, business_investment,
  qard_hasanah_outstanding, welfare_expense, misc_expense
) VALUES (
  1, '2026-11-20', 18000, 658740, 0, 0, 487625, 26840, 5000, 3850
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_sales (id, date, title, buyer_name, cost_price, sale_price, total_installments, due_date, note)
VALUES (
  'sale-opening-1',
  '2026-11-20',
  'প্রারম্ভিক বই মুরাবাহা বিনিয়োগ (মিটিং হিসাব)',
  'চলমান মুরাবাহা পোর্টফোলিও',
  487625,
  487625,
  12,
  '2027-12-31',
  '২০ নভেম্বর ২০২৬ পর্যন্ত মোট ব্যবসায় বিনিয়োগ।'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.qard_loans (id, date, borrower_name, principal, expected_return_date, reason)
VALUES (
  'loan-opening-1',
  '2026-11-20',
  'প্রারম্ভিক কর্জে হাসানাহ (মিটিং হিসাব)',
  26840,
  '2027-06-30',
  '২০ নভেম্বর ২০২৬ পর্যন্ত প্রদত্ত কর্জে হাসানাহ'
) ON CONFLICT (id) DO NOTHING;

-- ৯০ জন সদস্যের প্রাথমিক তালিকা (১–৫১: ৮–১২ মাস, ৫২–৮২: ১–৭ মাস, ৮৩–৯০: ০ মাস)
INSERT INTO public.members (
  id, name, phone, address, shares, paid_months_2026, paid_months_2027,
  admission_paid, opening_savings, opening_welfare, note
)
SELECT
  i AS id,
  'সদস্য ' || lpad(i::text, 2, '0') AS name,
  CASE
    WHEN i IN (2, 4, 7, 33, 47, 70, 76, 82, 86) THEN ''
    WHEN i IN (22, 23, 24) THEN '01700000022'
    ELSE '0170000' || lpad(i::text, 4, '0')
  END AS phone,
  '' AS address,
  1 AS shares,
  CASE
    WHEN i <= 25 THEN ARRAY[1,2,3,4,5,6,7,8,9,10,11]
    WHEN i <= 40 THEN ARRAY[1,2,3,4,5,6,7,8,9,10]
    WHEN i <= 51 THEN ARRAY[1,2,3,4,5,6,7,8]
    WHEN i <= 65 THEN ARRAY[1,2,3,4,5,6]
    WHEN i <= 75 THEN ARRAY[1,2,3,4]
    WHEN i <= 82 THEN ARRAY[1,2]
    ELSE '{}'::INTEGER[]
  END AS paid_months_2026,
  '{}'::INTEGER[] AS paid_months_2027,
  200 AS admission_paid,
  CASE
    WHEN i <= 25 THEN 11 * 500
    WHEN i <= 40 THEN 10 * 500
    WHEN i <= 51 THEN 8 * 500
    WHEN i <= 65 THEN 6 * 500
    WHEN i <= 75 THEN 4 * 500
    WHEN i <= 82 THEN 2 * 500
    ELSE 0
  END AS opening_savings,
  CASE
    WHEN i <= 25 THEN 11 * 20
    WHEN i <= 40 THEN 10 * 20
    WHEN i <= 51 THEN 8 * 20
    WHEN i <= 65 THEN 6 * 20
    WHEN i <= 75 THEN 4 * 20
    WHEN i <= 82 THEN 2 * 20
    ELSE 0
  END AS opening_welfare,
  trim(both ' | ' FROM
    CASE WHEN i IN (2, 4, 7, 33, 47, 70, 76, 82, 86) THEN 'মোবাইল নম্বর অসম্পূর্ণ বা নেই — যাচাই প্রয়োজন' ELSE '' END
    || CASE WHEN i IN (22, 23, 24) THEN 'সদস্য ২২, ২৩, ২৪-এর একই মোবাইল নম্বর — যাচাই প্রয়োজন' ELSE '' END
    || CASE WHEN i IN (7, 10, 46) THEN ' | মাসের সংখ্যা ও সময়কাল রশিদের সাথে মেলানো বাকি' ELSE '' END
  ) AS note
FROM generate_series(1, 90) AS s(i)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.audit_log (id, timestamp, actor, action, details)
VALUES (
  'audit-init',
  '2026-11-20T10:00:00Z',
  'সিস্টেম',
  'প্রারম্ভিক হিসাব সংযুক্ত',
  '২০ নভেম্বর ২০২৬ মিটিংয়ের ভিত্তিতে ৯০ জন সদস্য ও ৳১,৫৩,৪২৫ প্রারম্ভিক হাতে থাকা টাকা সেট করা হয়েছে।'
) ON CONFLICT (id) DO NOTHING;
