package com.gadatiaamaan.server;

import com.gadatiaamaan.server.sample.DataService;
import com.gadatiaamaan.server.sample.DemoMode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

/** The demo profile loads sample data on first start, and doesn't bring it back after the user deletes it. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Import({TestcontainersConfiguration.class, FakeAiClient.Config.class})
class DemoModeTests {

    @Autowired MockMvc mvc;
    @Autowired DataService dataService;
    @Autowired DemoMode demoMode;

    @Test
    void loadsSampleDataOnceAndRespectsDeletion() throws Exception {
        mvc.perform(get("/api/profile")).andExpect(jsonPath("$.fullName").value("Morgan Ellis"));
        mvc.perform(get("/api/app")).andExpect(jsonPath("$.data.hasSampleData").value(true));

        dataService.deleteAllData();
        demoMode.run(null); // as on the next start
        assertThat(dataService.summary().empty()).isTrue();
    }
}
