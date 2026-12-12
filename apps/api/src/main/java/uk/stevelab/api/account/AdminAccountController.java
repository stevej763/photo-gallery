package uk.stevelab.api.account;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The admin's sign-in password. These endpoints sit behind HTTP Basic like every admin endpoint: the admin
 * server calls them with ADMIN_USERNAME / ADMIN_PASSWORD, its own credential, on behalf of the person signing in.
 */
@RestController
@RequestMapping("/api/v1/admin/account")
public class AdminAccountController {
    private final AdminAccountService adminAccountService;

    public AdminAccountController(AdminAccountService adminAccountService) {
        this.adminAccountService = adminAccountService;
    }

    @GetMapping
    public AdminAccountResponse get() {
        return adminAccountService.get();
    }

    /** 200 with the account when the username and password are right, otherwise 401. */
    @PostMapping("/sign-in")
    public AdminAccountResponse signIn(@RequestBody SignInRequest request) {
        return adminAccountService.signIn(request.username(), request.password());
    }

    @PutMapping("/password")
    public AdminAccountResponse changePassword(@RequestBody ChangePasswordRequest request) {
        return adminAccountService.changePassword(request.currentPassword(), request.newPassword());
    }
}
