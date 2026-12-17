package com.gadatiaamaan.server.service;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;

/**
 * Guards server-side fetches of user-supplied URLs (SSRF). On a hosted deployment, a URL such as
 * {@code http://169.254.169.254/} or {@code http://localhost:5432/} would otherwise let a caller read the cloud
 * metadata service or probe internal ports through the server.
 */
public final class PublicUrls {

    private PublicUrls() {
    }

    /** True if {@code url} is http(s) and every address its host resolves to is publicly routable. */
    public static boolean isPublic(String url) {
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme();
            if (uri.getHost() == null || !("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
                return false;
            }
            InetAddress[] addresses = InetAddress.getAllByName(uri.getHost());
            for (InetAddress address : addresses) {
                if (!isPublicAddress(address)) return false;
            }
            return addresses.length > 0;
        } catch (IllegalArgumentException | UnknownHostException e) {
            return false;
        }
    }

    static boolean isPublicAddress(InetAddress address) {
        if (address.isAnyLocalAddress() || address.isLoopbackAddress() || address.isLinkLocalAddress()
                || address.isSiteLocalAddress() || address.isMulticastAddress()) {
            return false;
        }
        byte[] b = address.getAddress();
        if (b.length == 4) {
            int first = b[0] & 0xff;
            int second = b[1] & 0xff;
            // 100.64.0.0/10 (carrier-grade NAT) and 0.0.0.0/8 are not public either.
            return first != 0 && !(first == 100 && second >= 64 && second < 128);
        }
        // IPv6 unique local addresses (fc00::/7).
        return (b[0] & 0xfe) != 0xfc;
    }
}
