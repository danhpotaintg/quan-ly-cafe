package vn.ptit.coffee.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

//thiet lap co che bao mat cho toan he thong
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    // Tiêm bộ lọc JWT để xác thực người dùng trong mỗi request
    private final JwtAuthenticationFilter jwtFilter;

    // Khai báo bộ mã hóa mật khẩu BCrypt
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // Cấu hình chuỗi bộ lọc bảo mật cho hệ thống
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                // Tắt CSRF vì hệ thống sử dụng JWT và không lưu session
                .csrf(csrf -> csrf.disable())

                // Không tạo hoặc lưu session trên server
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // Cấu hình quyền truy cập cho từng nhóm API
                .authorizeHttpRequests(auth -> auth

                        // Cho phép truy cập file giao diện và API công khai mà không cần đăng nhập
                        .requestMatchers("/", "/index.html", "/css/**", "/js/**", "/components/**", "/images/**", "/favicon.ico").permitAll()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/public/**").permitAll()

                        // Chỉ Thu ngân và Quản lý được truy cập API bán hàng
                        .requestMatchers("/api/pos/**").hasAnyRole("CASHIER", "MANAGER")

                        // Chỉ Nhân viên pha chế và Quản lý được truy cập API pha chế
                        .requestMatchers("/api/barista/**").hasAnyRole("BARISTA", "MANAGER")

                        // Chỉ Thủ kho và Quản lý được truy cập API kho
                        .requestMatchers("/api/inventory/**").hasAnyRole("STOREKEEPER", "MANAGER")

                        // Chỉ Quản lý được truy cập API quản lý hệ thống
                        .requestMatchers("/api/manager/**").hasRole("MANAGER")

                        // Các API còn lại yêu cầu người dùng phải đăng nhập
                        .anyRequest().authenticated()
                )

                // Đặt bộ lọc JWT trước bộ lọc xác thực username/password của Spring Security
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}