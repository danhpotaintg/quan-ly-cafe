package vn.ptit.coffee.dto;
import lombok.Data;
import java.math.BigDecimal;
import java.util.List;
@Data
public class CreateOrderRequest {
    private Long branchId;
    private String qrToken;
    private Long tableId;
    private String orderChannel; // POS or QR_TABLE
    private String paymentMethod; // CASH, VIETQR, CARD
    private BigDecimal discountAmount;
    private List<OrderItemRequest> items;
}
