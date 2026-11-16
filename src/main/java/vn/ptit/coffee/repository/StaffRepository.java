package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Staff;
public interface StaffRepository extends JpaRepository<Staff, Long> {}
