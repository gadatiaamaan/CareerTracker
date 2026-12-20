package com.gadatiaamaan.server;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sign-in when APP_PASSWORD is set (prd.md, "Hosting"). */
@SpringBootTest(properties = {"app.auth.password=correct horse battery staple",
        "app.cors.allowed-origin=https://frontend.example"})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, FakeAiClient.Config.class})
class AuthApiTests {

    @Autowired MockMvc mvc;

    @Test
    void apiRequiresSignInButHealthAndStatusDoNot() throws Exception {
        mvc.perform(get("/api/jobs"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Sign in to continue."));
        mvc.perform(get("/api/health")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/status"))
                .andExpect(jsonPath("$.authEnabled").value(true))
                .andExpect(jsonPath("$.authenticated").value(false));
    }

    @Test
    void signInOpensTheApiAndSignOutClosesIt() throws Exception {
        MockHttpSession session = new MockHttpSession();
        String before = session.getId();
        login("correct horse battery staple", session, "10.0.0.1").andExpect(status().isNoContent());
        org.assertj.core.api.Assertions.assertThat(session.getId()).isNotEqualTo(before); // no session fixation

        mvc.perform(get("/api/jobs").session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/auth/status").session(session)).andExpect(jsonPath("$.authenticated").value(true));

        mvc.perform(post("/api/auth/logout").session(session)).andExpect(status().isNoContent());
        mvc.perform(get("/api/jobs").session(session)).andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordIsRejectedAndRepeatedFailuresAreLimited() throws Exception {
        for (int i = 0; i < 5; i++) {
            login("guess " + i, new MockHttpSession(), "10.0.0.2")
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.message").value("Incorrect password."));
        }
        login("correct horse battery staple", new MockHttpSession(), "10.0.0.2")
                .andExpect(status().isTooManyRequests());
        // Other addresses are unaffected.
        login("correct horse battery staple", new MockHttpSession(), "10.0.0.3")
                .andExpect(status().isNoContent());
    }

    @Test
    void onlyTheConfiguredFrontendCanSignInFromAnotherOrigin() throws Exception {
        for (var entry : java.util.Map.of("https://frontend.example", 204, "https://other.example", 403).entrySet()) {
            mvc.perform(post("/api/auth/login").header("Origin", entry.getKey())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"password\":\"correct horse battery staple\"}"))
                    .andExpect(status().is(entry.getValue()));
        }
    }

    private ResultActions login(String password, MockHttpSession session, String address) throws Exception {
        return mvc.perform(post("/api/auth/login").session(session)
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                })
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"" + password + "\"}"));
    }
}
