package vn.ptit.coffee.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Product;

import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {
    boolean existsByCode(String code);
    Optional<Product> findByCode(String code);
}

