BEGIN;
INSERT INTO customers (id,name,email,delivery_country,order_currency,completed_orders_count,abandoned_orders_count) VALUES
('c1','Alice Morgan','alice@example.com','GB','GBP',3,1),
('c2','Sean Murphy','sean@example.com','IE','EUR',1,0);
INSERT INTO discount_coupons VALUES
('c1','SAVE10',false,10,NULL),('c1','TECH15',false,15,'electronics'),('c1','OLD20',true,20,NULL),('c2','HOME10',false,10,'furniture');
INSERT INTO products VALUES
('p1','Desk','Compact oak desk',8,false,'furniture',12000,14000),
('p2','Headphones','Wireless headphones',12,false,'electronics',4500,5200),
('p3','Desk lamp','Adjustable lamp',0,true,'electronics',2500,2900),
('p4','Chair','Office chair',0,false,'furniture',8000,9500),
('p5','Notebook','Plain paper notebook',20,false,NULL,500,600),
('p6','UK exclusive cable','USB cable',10,false,'electronics',900,NULL);
COMMIT;
