package vn.ptit.coffee.dto;
import lombok.Data;
import java.util.List;
@Data
public class CreateImportRequest {
    private Long branchId;
    private Long supplierId;
    private List<ImportItemRequest> items;
}
