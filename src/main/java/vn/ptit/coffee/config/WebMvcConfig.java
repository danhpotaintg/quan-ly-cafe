package vn.ptit.coffee.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.File;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Đường dẫn tuyệt đối tới thư mục src/main/resources/static/images/
        File srcImagesDir = new File("src/main/resources/static/images");
        String srcImagesPath = srcImagesDir.toURI().toString();

        // Ưu tiên đọc trực tiếp từ thư mục mã nguồn src/main/resources/static/images/
        // để khi thêm ảnh mới vào máy, web sẽ nhận ngay lập tức mà không cần build lại dự án.
        registry.addResourceHandler("/images/**")
                .addResourceLocations(srcImagesPath, "classpath:/static/images/");
    }
}
