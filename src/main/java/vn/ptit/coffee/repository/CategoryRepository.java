package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Category;
import java.util.List;

// Repository quản lý dữ liệu danh mục sản phẩm - Đào Đức Đông
public interface CategoryRepository extends JpaRepository<Category, Long> {

    // Lấy danh sách danh mục và sắp xếp theo thứ tự hiển thị tăng dần - Đào Đức Đông
    List<Category> findAllByOrderByDisplayOrderAsc();
}

