package vn.ptit.coffee.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import vn.ptit.coffee.dto.LoginRequest;
import vn.ptit.coffee.dto.LoginResponse;
import vn.ptit.coffee.entity.Member;
import vn.ptit.coffee.entity.Staff;
import vn.ptit.coffee.repository.MemberRepository;
import vn.ptit.coffee.repository.StaffRepository;
import vn.ptit.coffee.security.JwtUtils;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final MemberRepository memberRepository;
    private final StaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    public LoginResponse login(LoginRequest req) {
        Member member = memberRepository.findByUsername(req.getUsername())
                .orElseThrow(() -> new RuntimeException("Tài khoản không tồn tại!"));
        if (!Boolean.TRUE.equals(member.getActive())) {
            throw new RuntimeException("Tài khoản đã bị vô hiệu hóa!");
        }
        if (!passwordEncoder.matches(req.getPassword(), member.getPasswordHash())) {
            throw new RuntimeException("Mật khẩu không chính xác!");
        }
        Long branchId = null;
        String branchName = "Toàn chuỗi";
        Staff staff = staffRepository.findById(member.getId()).orElse(null);
        if (staff != null && staff.getBranch() != null) {
            branchId = staff.getBranch().getId();
            branchName = staff.getBranch().getName();
        }
        String token = jwtUtils.generateToken(member.getUsername(), member.getRole(), member.getId(), branchId);
        return new LoginResponse(token, member.getId(), member.getUsername(), member.getFullName(), member.getRole(), branchId, branchName);
    }
}
