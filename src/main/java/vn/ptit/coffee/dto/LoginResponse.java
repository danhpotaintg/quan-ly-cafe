package vn.ptit.coffee.dto;
import lombok.AllArgsConstructor;
import lombok.Data;
@Data @AllArgsConstructor
public class LoginResponse {
    private String token;
    private Long memberId;
    private String username;
    private String fullName;
    private String role;
    private Long branchId;
    private String branchName;
}
