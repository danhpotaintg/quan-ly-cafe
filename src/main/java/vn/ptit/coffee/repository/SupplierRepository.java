package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Supplier;
public interface SupplierRepository extends JpaRepository<Supplier, Long> {}
