package vn.ptit.coffee.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.List;

// Xac thuc nguoi dung thong qua JWT
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtUtils jwtUtils;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // Lấy JWT từ header Authorization của request
        String header = request.getHeader("Authorization");

        // Kiểm tra header có chứa token theo định dạng Bearer hay không
        if (header != null && header.startsWith("Bearer ")) {

            // Cắt bỏ tiền tố "Bearer " để lấy JWT
            String token = header.substring(7);

            // Kiểm tra tính hợp lệ của JWT
            if (jwtUtils.validateToken(token)) {

                // Giải mã JWT để lấy các thông tin được lưu trong token
                Claims claims = jwtUtils.parseClaims(token);

                // Lấy tên người dùng từ Subject của JWT
                String username = claims.getSubject();

                // Lấy vai trò của người dùng từ JWT
                String role = claims.get("role", String.class);

                // Tạo đối tượng xác thực chứa username, thông tin JWT và quyền của người dùng
                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(
                                username,
                                claims,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role))
                        );

                // Lưu thông tin xác thực vào SecurityContext để Spring Security sử dụng
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        }

        // Tiếp tục chuyển request đến các bộ lọc tiếp theo trong hệ thống
        filterChain.doFilter(request, response);
    }
}