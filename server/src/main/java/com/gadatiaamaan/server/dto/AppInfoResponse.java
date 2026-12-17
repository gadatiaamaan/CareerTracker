package com.gadatiaamaan.server.dto;

/**
 * Facts the frontend needs to adapt itself.
 *
 * @param aiEnabled  whether {@code OPENAI_API_KEY} is set; AI buttons are disabled otherwise
 * @param publicDemo whether this is a hosted demo that resets itself ({@code DEMO_RESET_CRON} set)
 */
public record AppInfoResponse(boolean aiEnabled, boolean publicDemo, DataSummary data) {
}
