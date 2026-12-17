package com.gadatiaamaan.server.dto;

/**
 * @param authEnabled   whether this server requires sign-in ({@code APP_PASSWORD} is set)
 * @param authenticated whether the caller may use the API
 */
public record AuthStatusResponse(boolean authEnabled, boolean authenticated) {
}
