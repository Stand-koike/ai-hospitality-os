ALTER TABLE `guest_food_avoidances` ADD `related_reservation_id` text REFERENCES reservations(id);
