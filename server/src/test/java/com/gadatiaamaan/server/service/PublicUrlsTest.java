package com.gadatiaamaan.server.service;

import org.junit.jupiter.api.Test;

import java.net.InetAddress;

import static org.assertj.core.api.Assertions.assertThat;

class PublicUrlsTest {

    @Test
    void rejectsLocalAndPrivateTargets() {
        assertThat(PublicUrls.isPublic("http://localhost:8080/")).isFalse();
        assertThat(PublicUrls.isPublic("http://127.0.0.1/")).isFalse();
        assertThat(PublicUrls.isPublic("http://10.0.0.5/")).isFalse();
        assertThat(PublicUrls.isPublic("http://192.168.1.1/")).isFalse();
        assertThat(PublicUrls.isPublic("http://172.16.0.1/")).isFalse();
        assertThat(PublicUrls.isPublic("http://169.254.169.254/latest/meta-data/")).isFalse();
        assertThat(PublicUrls.isPublic("http://[::1]/")).isFalse();
        assertThat(PublicUrls.isPublic("http://0.0.0.0/")).isFalse();
        assertThat(PublicUrls.isPublic("http://100.64.0.1/")).isFalse();
        assertThat(PublicUrls.isPublic("file:///etc/passwd")).isFalse();
        assertThat(PublicUrls.isPublic("not a url")).isFalse();
    }

    @Test
    void acceptsPublicAddresses() throws Exception {
        assertThat(PublicUrls.isPublicAddress(InetAddress.getByName("93.184.215.14"))).isTrue();
        assertThat(PublicUrls.isPublicAddress(InetAddress.getByName("2606:4700::1111"))).isTrue();
        assertThat(PublicUrls.isPublic("https://8.8.8.8/jobs/1")).isTrue();
    }
}
