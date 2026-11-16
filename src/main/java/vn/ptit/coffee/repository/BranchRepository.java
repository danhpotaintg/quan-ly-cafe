package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Branch;
public interface BranchRepository extends JpaRepository<Branch, Long> {}
