CREATE UNIQUE INDEX "email_automations_one_active_demo_confirmation"
ON "email_automations" ("trigger")
WHERE "is_active" AND "trigger" = 'DEMO_CONFIRMATION';
