-- Formix database schema. Run once in Supabase: SQL Editor > New query > paste > Run.
-- All tables have RLS enabled with NO public policies: only the server (service role key) can read/write.

create extension if not exists pgcrypto;

create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description_en text not null default '',
  description_ar text not null default '',
  applications_en text not null default '',
  applications_ar text not null default '',
  properties jsonb not null default '{"strength":3,"flexibility":1,"heat":1,"ease":4}',
  density numeric not null default 1.24 check (density > 0),     -- g/cm3
  price_per_gram numeric not null default 3 check (price_per_gram >= 0), -- EGP per gram
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists colors (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_ar text not null,
  hex text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists material_colors (
  material_id uuid not null references materials(id) on delete cascade,
  color_id uuid not null references colors(id) on delete cascade,
  primary key (material_id, color_id)
);

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'
);

create table if not exists uploads (
  id uuid primary key,
  storage_path text not null,
  original_name text not null,
  ext text not null,
  size_bytes bigint not null,
  status text not null default 'pending' check (status in ('pending','ready')),
  metrics jsonb,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  status text not null default 'pending_review' check (status in (
    'pending_review','awaiting_confirmation','confirmed','printing',
    'ready_for_pickup','out_for_delivery','completed','cancelled')),
  upload_id uuid unique references uploads(id) on delete set null,
  model_filename text not null,
  model_path text not null,
  material_id uuid references materials(id) on delete set null,
  material_name text not null,
  color_id uuid references colors(id) on delete set null,
  color_name_en text not null,
  color_name_ar text not null,
  color_hex text not null,
  layer_height numeric not null,
  infill int not null,
  quantity int not null check (quantity > 0),
  supports boolean not null default false,
  high_quality boolean not null default false,
  weight_per_item_g numeric not null,
  total_weight_g numeric not null,
  estimate_method text not null,
  price_breakdown jsonb not null default '[]',
  estimated_price numeric not null,       -- total in EGP incl. delivery fee, computed server-side
  final_price numeric,                    -- set by admin after review
  final_weight_g numeric,                 -- set by admin after review
  customer_name text not null,
  phone text not null,
  whatsapp text,
  email text,
  governorate text,
  city text,
  address text,
  notes text,
  delivery_method text not null check (delivery_method in ('pickup','delivery')),
  delivery_fee numeric not null default 0,
  internal_notes text not null default '',
  customer_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on orders (created_at desc);
create index if not exists orders_status_idx on orders (status);

create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  message text not null,
  created_at timestamptz not null default now()
);

alter table materials enable row level security;
alter table colors enable row level security;
alter table material_colors enable row level security;
alter table settings enable row level security;
alter table uploads enable row level security;
alter table orders enable row level security;
alter table contact_messages enable row level security;

-- Private storage bucket for customer models (not public; 50 MB limit).
insert into storage.buckets (id, name, public, file_size_limit)
values ('models', 'models', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

-- ---------- Seed data (EDIT PRICES IN THE ADMIN DASHBOARD; these are examples) ----------
insert into settings (id, data) values (1, '{
  "base_fee": 30,
  "processing_fee": 0,
  "support_fee": 20,
  "min_order": 80,
  "delivery_fee": 60,
  "high_quality_percent": 25,
  "layer_multipliers": {"0.12": 1.3, "0.16": 1.15, "0.2": 1, "0.28": 0.95},
  "discount_percent": 0,
  "bulk_discount_qty": 10,
  "bulk_discount_percent": 0,
  "estimator": {"wall_count": 3, "line_width": 0.45, "top_bottom_layers": 4, "waste_factor": 1.05, "support_density": 0.15, "support_height_factor": 0.25}
}') on conflict (id) do nothing;

insert into materials (slug, name, description_en, description_ar, applications_en, applications_ar, properties, density, price_per_gram, sort_order) values
('pla', 'PLA',
 'The easiest filament to print. Rigid, sharp details and a clean finish. Best for display parts and prototypes.',
 'أسهل خامة في الطباعة. صلبة وتفاصيلها حادة وشكلها نظيف. مناسبة للمجسمات والنماذج الأولية.',
 'Prototypes, figurines, desk organizers, enclosures for indoor use',
 'نماذج أولية، مجسمات، منظمات مكتب، علب للاستخدام الداخلي',
 '{"strength":3,"flexibility":1,"heat":1,"ease":5}', 1.24, 2.5, 1),
('petg', 'PETG',
 'Tougher than PLA with better heat and moisture resistance. A good all-round choice for functional parts.',
 'أقوى من PLA وتتحمل الحرارة والرطوبة أكتر. اختيار ممتاز للقطع العملية.',
 'Mechanical parts, brackets, water-exposed parts, outdoor use',
 'قطع ميكانيكية، حوامل، قطع معرضة للمياه، استخدام خارجي',
 '{"strength":4,"flexibility":2,"heat":3,"ease":4}', 1.27, 3, 2),
('tpu', 'TPU',
 'Flexible, rubber-like filament that bends and absorbs impact without breaking.',
 'خامة مرنة زي المطاط، بتتني وتمتص الصدمات من غير ما تتكسر.',
 'Phone cases, gaskets, grips, shock absorbers, wearable parts',
 'جرابات موبايل، جوانات، مقابض، ماصّات صدمات، قطع للارتداء',
 '{"strength":3,"flexibility":5,"heat":2,"ease":2}', 1.21, 4, 3)
on conflict (slug) do nothing;

insert into colors (name_en, name_ar, hex, sort_order) values
('Black','أسود','#1A1A1A',1), ('White','أبيض','#F2F2F2',2), ('Red','أحمر','#D9302C',3),
('Blue','أزرق','#2B5CE0',4), ('Green','أخضر','#2E9E5B',5), ('Yellow','أصفر','#F2C21B',6),
('Gray','رمادي','#8A8F98',7), ('Orange','برتقالي','#F07A1A',8);

insert into material_colors (material_id, color_id)
select m.id, c.id from materials m cross join colors c
where not (m.slug = 'tpu' and c.name_en in ('Yellow','Green'))
on conflict do nothing;
