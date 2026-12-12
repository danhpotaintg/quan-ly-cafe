package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.RecipeItem;
import java.util.List;

// Repository quản lý dữ liệu công thức nguyên liệu của sản phẩm - Nguyễn Khắc Thành Đạt
public interface RecipeItemRepository extends JpaRepository<RecipeItem, Long> {

    // Lấy danh sách nguyên liệu trong công thức theo kích cỡ sản phẩm - Nguyễn Khắc Thành Đạt
    List<RecipeItem> findByProductSizeId(Long productSizeId);

    // Xóa toàn bộ nguyên liệu trong công thức theo kích cỡ sản phẩm - Nguyễn Khắc Thành Đạt
    void deleteByProductSizeId(Long productSizeId);
}

