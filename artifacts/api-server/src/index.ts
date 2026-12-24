// env validation runs as a side effect of this import (see
// config/env.ts) — deliberately the very first thing this process
// does, before touching the database, Redis, or Express, so
// misconfiguration fails fast with a clear message instead of a
// confusing downstream error.
import { env } from "./config/env";
import app from "./app";
import { logger } from "./lib/logger";
import { startTaskReminderScheduler } from "./services/task-reminders.service";
import { startTaskReminderEmailOutboxWorker } from "./services/task-reminder-email-outbox.service";
import { startMeetingReminderScheduler } from "./services/work-meeting-reminders.service";
import { refreshFxRatesIfDue } from "./services/fx-rates.service";
import { isEmailDeliveryConfigured, verifyEmailTransport } from "./services/email.service";

app.listen(env.PORT, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port: env.PORT, env: env.NODE_ENV }, "Server listening");
  startTaskReminderScheduler();
  startMeetingReminderScheduler();
  void refreshFxRatesIfDue();
  const fxRefreshTimer = setInterval(() => { void refreshFxRatesIfDue(); }, 6 * 60 * 60 * 1000);
  fxRefreshTimer.unref();
  startTaskReminderEmailOutboxWorker();
  if (isEmailDeliveryConfigured()) {
    void verifyEmailTransport().then((verified) => {
      if (verified) logger.info("SMTP transport verified");
    });
  }
});
