package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Product;
public interface ProductRepository extends JpaRepository<Product, Long> {}
