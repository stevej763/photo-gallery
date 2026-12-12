package uk.stevelab.api.collections;

import java.util.Arrays;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

/** The private-collection session token, sent by the web app in the cookie it set after a correct PIN. */
public final class AccessCookies {
    private AccessCookies() {
    }

    public static String cookieName(String slug) {
        return "frame-collection-" + slug;
    }

    public static String token(String slug, HttpServletRequest request) {
        if (request.getCookies() == null) return null;
        return Arrays.stream(request.getCookies()).filter(cookie -> cookie.getName().equals(cookieName(slug)))
                .map(Cookie::getValue).findFirst().orElse(null);
    }
}
