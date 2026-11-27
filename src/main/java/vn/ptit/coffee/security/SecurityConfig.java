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

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtFilter;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // Static Frontend files & Public QR Customer APIs (Khách hàng không cần đăng nhập)
                .requestMatchers("/", "/index.html", "/css/**", "/js/**", "/components/**", "/images/**", "/favicon.ico").permitAll()
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/api/public/**").permitAll()

                // Phân quyền theo từng Tác nhân (RBAC)
                // Thu ngân (Cashier) & Quản lý (Manager)
                .requestMatchers("/api/pos/**").hasAnyRole("CASHIER", "MANAGER")

                // Pha chế (Barista) & Quản lý (Manager)
                .requestMatchers("/api/barista/**").hasAnyRole("BARISTA", "MANAGER")

                // Thủ kho (Storekeeper) & Quản lý (Manager)
                .requestMatchers("/api/inventory/**").hasAnyRole("STOREKEEPER", "MANAGER")

                // Quản lý (Manager) - Thiết lập công thức, thực đơn, chi nhánh, báo cáo
                .requestMatchers("/api/manager/**").hasRole("MANAGER")

                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
