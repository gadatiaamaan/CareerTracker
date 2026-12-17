package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.ai.AiClient;
import com.gadatiaamaan.server.dto.AppInfoResponse;
import com.gadatiaamaan.server.dto.DataSummary;
import com.gadatiaamaan.server.dto.DeleteAllDataRequest;
import com.gadatiaamaan.server.dto.SampleRemovalResult;
import com.gadatiaamaan.server.sample.DataService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** App-wide information and data management: sample data and starting fresh. */
@RestController
@RequestMapping("/api/app")
public class AppController {

    private final DataService dataService;
    private final AiClient ai;
    private final boolean publicDemo;

    public AppController(DataService dataService, AiClient ai, @Value("${app.demo.reset-cron:-}") String resetCron) {
        this.dataService = dataService;
        this.ai = ai;
        this.publicDemo = !"-".equals(resetCron) && !resetCron.isBlank();
    }

    @GetMapping
    public AppInfoResponse info() {
        return new AppInfoResponse(ai.isConfigured(), publicDemo, dataService.summary());
    }

    @PostMapping("/sample-data")
    @ResponseStatus(HttpStatus.CREATED)
    public DataSummary loadSampleData() {
        return dataService.loadSampleData();
    }

    @DeleteMapping("/sample-data")
    public SampleRemovalResult removeSampleData() {
        return dataService.removeSampleData();
    }

    @PostMapping("/delete-all-data")
    public DataSummary deleteAllData(@Valid @RequestBody DeleteAllDataRequest request) {
        return dataService.deleteAllData();
    }
}
