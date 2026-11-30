delete from orders where customer_id in (select id from auth.users where email like '%@example.test');
delete from auth.users where email like '%@example.test';
delete from product where product_id > 11 and product_id not in (select product_id from order_items);
