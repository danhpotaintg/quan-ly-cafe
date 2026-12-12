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

//Xu ly quy trinh dang nhap, xac minh tai khoan mat khau
@Service
@RequiredArgsConstructor
public class AuthService {
    private final MemberRepository memberRepository;
    private final StaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    // Xử lý đăng nhập và trả về thông tin xác thực
    public LoginResponse login(LoginRequest req) {

        // Tìm tài khoản theo username, nếu không tồn tại thì báo lỗi
        Member member = memberRepository.findByUsername(req.getUsername())
                .orElseThrow(() -> new RuntimeException("Tài khoản không tồn tại!"));

        // Kiểm tra tài khoản có đang hoạt động hay không
        if (!Boolean.TRUE.equals(member.getActive())) {
            throw new RuntimeException("Tài khoản đã bị vô hiệu hóa!");
        }

        // So sánh mật khẩu nhập vào với mật khẩu đã được mã hóa trong cơ sở dữ liệu
        if (!passwordEncoder.matches(req.getPassword(), member.getPasswordHash())) {
            throw new RuntimeException("Mật khẩu không chính xác!");
        }

        // Khởi tạo thông tin chi nhánh mặc định cho tài khoản
        Long branchId = null;
        String branchName = "Toàn chuỗi";

        // Kiểm tra tài khoản có phải nhân viên được phân công chi nhánh hay không
        Staff staff = staffRepository.findById(member.getId()).orElse(null);

        // Nếu là nhân viên có chi nhánh thì lấy mã và tên chi nhánh
        if (staff != null && staff.getBranch() != null) {
            branchId = staff.getBranch().getId();
            branchName = staff.getBranch().getName();
        }

        // Tạo JWT chứa username, role, memberId và branchId
        String token = jwtUtils.generateToken(member.getUsername(), member.getRole(), member.getId(), branchId);

        // Trả về token và thông tin tài khoản cho Client
        return new LoginResponse(token, member.getId(), member.getUsername(), member.getFullName(), member.getRole(), branchId, branchName);
    }
}