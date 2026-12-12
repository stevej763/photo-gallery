package uk.stevelab.api.account;

public record ChangePasswordRequest(String currentPassword, String newPassword) {
}
