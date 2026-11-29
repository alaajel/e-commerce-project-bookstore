create table category(category_id bigint generated always as identity primary key, name text not null unique);
create table product(product_id bigint generated always as identity primary key, category_id bigint not null references category, name text not null, description text, price numeric(10,2) not null check(price>=0), stock int not null default 0 check(stock>=0), image_url text);
create table customers(customer_id uuid primary key references auth.users on delete cascade, full_name text not null, email text not null);
create table orders(order_id bigint generated always as identity primary key, customer_id uuid not null references customers, vat numeric(10,2) not null default 0, total numeric(10,2) not null default 0, payment_method text not null default 'cash_on_delivery' check(payment_method in('cash_on_delivery','card_on_delivery')), status text not null default 'pending' check(status in('pending','cancelled','completed')), shipping_address text not null, created_at timestamptz not null default now());
create table order_items(item_id bigint generated always as identity primary key, order_id bigint not null references orders on delete cascade, product_id bigint not null references product, quantity int not null check(quantity>0), unit_price numeric(10,2) not null);

create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into customers(customer_id,full_name,email) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

alter table category enable row level security; alter table product enable row level security;
alter table customers enable row level security; alter table orders enable row level security; alter table order_items enable row level security;
create policy "public read category" on category for select using (true);
create policy "public read product" on product for select using (true);
create policy "own profile read" on customers for select to authenticated using (customer_id=auth.uid());
create policy "own profile update" on customers for update to authenticated using (customer_id=auth.uid()) with check (customer_id=auth.uid());
create policy "own orders read" on orders for select to authenticated using (customer_id=auth.uid());
create policy "cancel own pending" on orders for update to authenticated using (customer_id=auth.uid() and status='pending') with check (customer_id=auth.uid() and status='cancelled');
create policy "delete own cancelled" on orders for delete to authenticated using (customer_id=auth.uid() and status='cancelled');
create policy "own items read" on order_items for select to authenticated using (exists(select 1 from orders o where o.order_id=order_items.order_id and o.customer_id=auth.uid()));
revoke update on orders from authenticated; grant update(status) on orders to authenticated;
grant usage on schema public to anon, authenticated;
grant select on category, product to anon, authenticated;
grant select on customers, order_items to authenticated;
grant select, delete on orders to authenticated;
grant update(full_name) on customers to authenticated;

create function place_order(items jsonb, address text, method text default 'cash_on_delivery') returns bigint language plpgsql security definer set search_path=public as $$
declare oid bigint; it jsonb; p product%rowtype; q int; v_sub numeric:=0; v_vat numeric;
begin
  if auth.uid() is null then raise exception 'Please log in'; end if;
  if method not in ('cash_on_delivery','card_on_delivery') then raise exception 'Invalid payment method'; end if;
  insert into orders(customer_id,shipping_address,payment_method) values(auth.uid(),address,method) returning order_id into oid;
  for it in select * from jsonb_array_elements(items) loop
    q:=(it->>'qty')::int;
    select * into p from product where product_id=(it->>'id')::bigint for update;
    if not found or q<1 or p.stock<q then raise exception 'Not enough stock for %', coalesce(p.name,'an item'); end if;
    update product set stock=stock-q where product_id=p.product_id;
    insert into order_items(order_id,product_id,quantity,unit_price) values(oid,p.product_id,q,p.price);
    v_sub:=v_sub+p.price*q;
  end loop;
  v_vat:=round(v_sub*0.05,2);
  update orders set vat=v_vat, total=v_sub+v_vat where order_id=oid;
  return oid;
end $$;
grant execute on function place_order(jsonb,text,text) to authenticated;

create function store_stats() returns json language sql security definer set search_path=public as $$
select json_build_object(
 'products',(select count(*) from product),
 'orders',(select count(*) from orders where status<>'cancelled'),
 'sales',(select coalesce(sum(total),0) from orders where status<>'cancelled'),
 'popular',(select coalesce(json_agg(t),'[]'::json) from (select p.name, sum(oi.quantity) sold from order_items oi join product p using(product_id) group by p.name order by sold desc limit 5) t),
 'low_stock',(select coalesce(json_agg(t),'[]'::json) from (select name,stock from product where stock<=5 order by stock) t));
$$;
grant execute on function store_stats() to anon, authenticated;

create function store_report(cat bigint default null) returns json language sql security definer set search_path=public as $$
with it as (
  select oi.quantity as q, oi.unit_price*oi.quantity as rev, p.name as pname, c.name as cname, date_trunc('month',o.created_at) as m
  from order_items oi join orders o using(order_id) join product p using(product_id) join category c using(category_id)
  where o.status<>'cancelled' and (cat is null or c.category_id=cat))
select json_build_object(
 'revenue',(select coalesce(sum(total),0) from orders where status<>'cancelled'),
 'orders',(select count(*) from orders where status<>'cancelled'),
 'customers',(select count(distinct customer_id) from orders where status<>'cancelled'),
 'avg_order',(select coalesce(round(avg(total),2),0) from orders where status<>'cancelled'),
 'top',(select coalesce(json_agg(t),'[]'::json) from (select pname as name, sum(q) as units from it group by pname order by units desc limit 10) t),
 'by_category',(select coalesce(json_agg(t),'[]'::json) from (select cname as name, sum(rev) as revenue from it group by cname order by revenue desc) t),
 'monthly',(select coalesce(json_agg(t),'[]'::json) from (select to_char(m,'YYYY-MM') as month, sum(rev) as revenue from it group by m order by m) t),
 'status',(select coalesce(json_agg(t),'[]'::json) from (select status as name, count(*) as total from orders group by status) t));
$$;
grant execute on function store_report(bigint) to anon, authenticated;

insert into category(name) values('Textbooks'),('Stationery'),('Calculators'),('Laptops & Accessories'),('Merchandise');
insert into product(category_id,name,description,price,stock) values
(1,'Database Systems Textbook','Relational design, SQL and transactions.',219.00,20),
(1,'Intro to Algorithms','Core algorithms and data structures.',275.00,12),
(1,'Web Development with JavaScript','HTML, CSS and JavaScript fundamentals.',165.00,15),
(2,'A4 Notebook Pack (3)','Ruled notebooks, 100 pages each.',31.00,60),
(2,'Gel Pen Set','Twelve smooth-writing colored pens.',23.00,4),
(3,'Scientific Calculator','Natural display, 240 functions.',92.00,25),
(3,'Graphing Calculator','Advanced graphing for engineering courses.',327.00,3),
(4,'Wireless Mouse','Compact ergonomic mouse.',55.00,40),
(4,'USB-C Hub 7-in-1','HDMI, USB-A, SD and Ethernet.',118.00,18),
(5,'University Hoodie','Soft cotton hoodie with campus logo.',143.00,30),
(5,'Campus Water Bottle','Insulated 500 ml bottle.',44.00,2);
