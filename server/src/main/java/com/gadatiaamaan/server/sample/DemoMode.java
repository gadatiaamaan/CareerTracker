package com.gadatiaamaan.server.sample;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * The {@code demo} profile: loads the sample data on first start, so the app opens ready to explore.
 *
 * <p>Locally, sample data is loaded once: an empty database that never had it gets it, and a database where it was
 * deleted stays empty. On a hosted public demo ({@code DEMO_RESET_CRON} set), the data is reset on every start and
 * on the schedule, so visitors always see the full sample.
 */
@Component
@Profile("demo")
@EnableScheduling
public class DemoMode implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoMode.class);

    private final DataService dataService;
    private final boolean publicDemo;

    public DemoMode(DataService dataService, @Value("${app.demo.reset-cron:-}") String resetCron) {
        this.dataService = dataService;
        this.publicDemo = !"-".equals(resetCron) && !resetCron.isBlank();
    }

    @Override
    public void run(ApplicationArguments args) {
        if (publicDemo) {
            dataService.resetToSampleData();
            log.info("Public demo: sample data reset.");
        } else if (!dataService.sampleDataEverLoaded() && dataService.summary().empty()) {
            dataService.loadSampleData();
        } else {
            log.info("Demo profile: sample data not loaded (the database has data, or sample data was deleted).");
        }
    }

    /** Disabled unless {@code DEMO_RESET_CRON} is set. Never enable it against a database holding real data. */
    @Scheduled(cron = "${app.demo.reset-cron:-}")
    public void scheduledReset() {
        dataService.resetToSampleData();
        log.info("Public demo: sample data reset on schedule.");
    }
}
