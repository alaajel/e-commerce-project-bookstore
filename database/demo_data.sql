insert into product(category_id, name, description, price, stock)
select c.category_id, v.n, v.d, v.p, v.s
from (values
('Textbooks','Calculus I Textbook','Limits, derivatives and integrals with worked examples.',185,22),
('Textbooks','Linear Algebra Textbook','Vectors, matrices and linear transformations.',170,18),
('Textbooks','Statistics for Business','Probability, sampling and hypothesis testing.',160,25),
('Textbooks','Principles of Economics','Micro and macroeconomics for first-year students.',210,14),
('Textbooks','Financial Accounting Fundamentals','Bookkeeping, statements and ratios.',195,20),
('Textbooks','Principles of Marketing','Segmentation, branding and the marketing mix.',180,16),
('Textbooks','Organizational Behavior','People, teams and management in organisations.',175,12),
('Textbooks','Operating Systems Concepts','Processes, memory, files and scheduling.',230,9),
('Textbooks','Computer Networks Textbook','Protocols, layers and network design.',240,11),
('Textbooks','Software Engineering Textbook','Requirements, design, testing and teamwork.',225,10),
('Textbooks','Artificial Intelligence Basics','Search, learning and intelligent agents.',260,7),
('Textbooks','Data Structures in Java','Lists, trees, graphs and algorithm analysis.',190,19),
('Textbooks','Python Programming for Beginners','Step-by-step introduction with exercises.',120,30),
('Textbooks','Physics for Engineers','Mechanics, waves, electricity and heat.',245,4),
('Stationery','Spiral Notebook A5','Ruled, 120 pages, hard cover.',12,80),
('Stationery','Highlighter Set (6)','Six pastel colours, chisel tip.',18,45),
('Stationery','Ballpoint Pens Pack (10)','Blue ink, smooth writing.',15,70),
('Stationery','Mechanical Pencil Set','Three 0.5 mm pencils with spare leads.',22,35),
('Stationery','Sticky Notes Multipack','Twelve pads in assorted colours.',14,55),
('Stationery','Index Cards (200)','Ruled 3 x 5 inch revision cards.',12,40),
('Stationery','Ring Binder A4','Two-ring binder with spine label.',16,3),
('Stationery','Stapler with Staples','Desktop stapler, 25 sheet capacity.',19,28),
('Stationery','Desk Organizer','Mesh organizer for pens and papers.',35,15),
('Stationery','Permanent Marker Set (4)','Fine tip, quick drying.',17,38),
('Stationery','Ruler and Geometry Set','Ruler, protractor, compass and set squares.',21,26),
('Stationery','Whiteboard Markers (4)','Dry-erase markers in four colours.',20,0),
('Stationery','Refill Paper A4 (500)','80 gsm white printer paper.',29,50),
('Stationery','Correction Tape (3)','Three clean-lift correction tapes.',13,60),
('Calculators','Basic Desktop Calculator','Large display, 12 digits.',28,40),
('Calculators','Financial Calculator','Interest, cash flow and depreciation functions.',135,12),
('Calculators','Programmable Calculator','Stores programs and formulas.',160,8),
('Calculators','Scientific Calculator Pro','Natural display, 417 functions.',115,20),
('Calculators','Solar Pocket Calculator','Compact, solar powered.',18,45),
('Calculators','Statistics Calculator','Regression and distribution functions.',98,15),
('Calculators','Engineering Calculator','Complex numbers, matrices and equations.',145,5),
('Calculators','Graphing Calculator Lite','Entry-level graphing for coursework.',210,2),
('Laptops & Accessories','Laptop Sleeve 15 inch','Padded water-resistant sleeve.',65,30),
('Laptops & Accessories','Laptop Backpack','Padded compartment, USB charging port.',149,22),
('Laptops & Accessories','USB Flash Drive 64 GB','USB 3.0, metal casing.',39,60),
('Laptops & Accessories','External SSD 500 GB','Portable solid state drive, USB-C.',289,10),
('Laptops & Accessories','Laptop Stand Adjustable','Aluminium stand with adjustable height.',85,25),
('Laptops & Accessories','Wireless Keyboard','Slim keyboard with long battery life.',79,28),
('Laptops & Accessories','Bluetooth Headphones','Over-ear, 30 hour battery.',129,18),
('Laptops & Accessories','Webcam Full HD','1080p webcam with built-in microphone.',99,14),
('Laptops & Accessories','Power Bank 20000 mAh','Fast charging, two USB ports.',119,20),
('Laptops & Accessories','USB-C Charger 65 W','Compact laptop and phone charger.',105,16),
('Laptops & Accessories','HDMI Cable 2 m','High-speed HDMI cable.',29,45),
('Laptops & Accessories','Mouse Pad Large','Non-slip extended mouse pad.',35,50),
('Laptops & Accessories','Laptop Cooling Pad','Two quiet fans, adjustable angle.',95,4),
('Laptops & Accessories','Phone Stand','Foldable aluminium phone stand.',25,35),
('Merchandise','Campus T-Shirt','Cotton t-shirt with campus logo.',69,40),
('Merchandise','Campus Cap','Adjustable embroidered cap.',49,30),
('Merchandise','Canvas Tote Bag','Reusable tote with zip pocket.',35,45),
('Merchandise','Campus Mug','Ceramic 350 ml mug.',29,50),
('Merchandise','Lanyard with Card Holder','Woven lanyard with ID holder.',15,70),
('Merchandise','Campus Hoodie Zip','Zip-up hoodie, soft fleece lining.',165,12),
('Merchandise','Sticker Pack','Ten waterproof campus stickers.',12,90),
('Merchandise','Campus Notebook Premium','Hard cover notebook with ribbon.',45,30),
('Merchandise','Umbrella Compact','Folding umbrella with campus logo.',55,3),
('Merchandise','Campus Backpack','Everyday backpack with laptop pocket.',139,15)
) as v(cat, n, d, p, s)
join category c on c.name = v.cat;

do $$
declare
  uids uuid[] := '{}';
  u uuid;
  i int;
  oid bigint;
  p record;
  q int;
  sub numeric;
  st text;
  pm text;
begin
  for i in 1..25 loop
    u := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, email_confirmed_at, created_at, updated_at)
    values(u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student' || i || '@example.test',
           jsonb_build_object('full_name', 'Demo Student ' || i), now(), now(), now());
    uids := uids || u;
  end loop;

  for i in 1..120 loop
    u := uids[1 + floor(random() * 25)::int];
    st := (array['completed','completed','completed','pending','cancelled'])[1 + floor(random() * 5)::int];
    pm := (array['cash_on_delivery','card_on_delivery'])[1 + floor(random() * 2)::int];
    insert into orders(customer_id, shipping_address, payment_method, status, created_at)
    values(u, 'Demo address ' || i || ', University City, UAE', pm, st, now() - (random() * 180 || ' days')::interval)
    returning order_id into oid;
    sub := 0;
    for p in select product_id, price from product order by random() limit 1 + floor(random() * 4)::int loop
      q := 1 + floor(random() * 3)::int;
      insert into order_items(order_id, product_id, quantity, unit_price) values(oid, p.product_id, q, p.price);
      sub := sub + p.price * q;
    end loop;
    update orders set vat = round(sub * 0.05, 2), total = sub + round(sub * 0.05, 2) where order_id = oid;
  end loop;
end $$;
