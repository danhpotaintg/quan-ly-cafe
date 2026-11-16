package vn.ptit.coffee.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import vn.ptit.coffee.repository.MemberRepository;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {
    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        memberRepository.findAll().forEach(m -> {
            if (m.getPasswordHash() != null && !m.getPasswordHash().startsWith("$2a$")) {
                m.setPasswordHash(passwordEncoder.encode(m.getPasswordHash()));
                memberRepository.save(m);
            }
        });
    }
}
