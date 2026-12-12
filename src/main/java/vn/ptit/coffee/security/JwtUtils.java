package vn.ptit.coffee.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

//tao JWT dang nhap
@Component
public class JwtUtils {

    // Lấy khóa bí mật dùng để ký và xác minh JWT từ file cấu hình
    @Value("${app.jwt.secret}")
    private String jwtSecret;

    // Lấy thời gian hết hạn của JWT từ file cấu hình
    @Value("${app.jwt.expiration-ms}")
    private long jwtExpirationMs;

    // Tạo khóa bí mật từ chuỗi cấu hình để ký và xác minh token
    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }

    // Tạo JWT chứa username, role, memberId và branchId của người dùng
    public String generateToken(String username, String role, Long memberId, Long branchId) {
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .claim("memberId", memberId)
                .claim("branchId", branchId)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + jwtExpirationMs))
                .signWith(getSigningKey())
                .compact();
    }

    // Giải mã JWT và lấy các thông tin (Claims) được lưu bên trong token
    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // Kiểm tra token có hợp lệ hay không, trả về false nếu token lỗi hoặc hết hạn
    public boolean validateToken(String token) {
        try {
            parseClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}