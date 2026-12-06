BEGIN;
CREATE TABLE customers (
 id text PRIMARY KEY, name text NOT NULL, email text NOT NULL,
 delivery_country text NOT NULL CHECK (delivery_country IN ('GB','IE')),
 order_currency text NOT NULL CHECK (order_currency IN ('GBP','EUR')),
 completed_orders_count integer NOT NULL DEFAULT 0 CHECK (completed_orders_count >= 0),
 abandoned_orders_count integer NOT NULL DEFAULT 0 CHECK (abandoned_orders_count >= 0)
);
CREATE UNIQUE INDEX customers_email_unique ON customers (lower(email));
CREATE TABLE discount_coupons (
 customer_id text REFERENCES customers(id), code text NOT NULL,
 expired boolean NOT NULL DEFAULT false, discount_percentage integer NOT NULL CHECK (discount_percentage BETWEEN 1 AND 100),
 category text CHECK (category IN ('furniture','electronics')),
 PRIMARY KEY(customer_id,code)
);
CREATE TABLE products (
 id text PRIMARY KEY, name text NOT NULL, short_description text NOT NULL,
 in_stock integer NOT NULL, allow_selling_when_out_of_stock boolean NOT NULL DEFAULT false,
 category text CHECK (category IN ('furniture','electronics')),
 gbp_minor integer CHECK (gbp_minor >= 0), eur_minor integer CHECK (eur_minor >= 0),
 CHECK (allow_selling_when_out_of_stock OR in_stock >= 0)
);
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id text NOT NULL REFERENCES customers(id),
 customer_email text NOT NULL, delivery_country text NOT NULL CHECK (delivery_country IN ('GB','IE')),
 currency text NOT NULL CHECK (currency IN ('GBP','EUR')), coupon_code text,
 payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','expired','refunded')),
 subtotal_minor bigint NOT NULL CHECK (subtotal_minor >= 0), discount_minor bigint NOT NULL CHECK (discount_minor BETWEEN 0 AND subtotal_minor),
 vat_minor bigint NOT NULL CHECK (vat_minor >= 0), total_minor bigint NOT NULL CHECK (total_minor = subtotal_minor - discount_minor + vat_minor),
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
 paid_at timestamptz, refunded_at timestamptz, CHECK (expires_at > created_at)
);
CREATE INDEX orders_expiry_idx ON orders(expires_at) WHERE payment_status = 'unpaid';
CREATE INDEX orders_created_idx ON orders(created_at DESC);
CREATE TABLE order_items (
 order_id uuid REFERENCES orders(id), product_id text REFERENCES products(id), product_name text NOT NULL,
 quantity integer NOT NULL CHECK (quantity > 0), unit_price_minor integer NOT NULL CHECK (unit_price_minor >= 0),
 discount_minor bigint NOT NULL CHECK (discount_minor BETWEEN 0 AND quantity::bigint * unit_price_minor),
 vat_rate integer NOT NULL CHECK (vat_rate IN (20,23)), vat_minor bigint NOT NULL CHECK (vat_minor >= 0),
 PRIMARY KEY(order_id,product_id)
);
CREATE TABLE payment_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 successful boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_successful_payment ON payment_attempts(order_id) WHERE successful;
CREATE TABLE email_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0), next_attempt_at timestamptz NOT NULL DEFAULT now(),
 sent_at timestamptz, last_error text
);
CREATE INDEX email_jobs_pending_idx ON email_jobs(next_attempt_at) WHERE sent_at IS NULL;
COMMIT;
