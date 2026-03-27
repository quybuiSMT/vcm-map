
01. Nhiệm vụ thứ nhất:
Tôi muốn dựng một ứng dụng: frontend là NextJs.
- Hiển thị bản đồ Bing Maps (tôi đã có API). 
- Trên ứng dụng có box search để tôi nhập địa chỉ lat, long tới vị trí mong muốn.
- Có công cụ chọn lựa khu vực trên bản đồ bằng cách vẽ hình đa giác. Cho phép: xoá các điểm đã chọn, xoá toàn bộ hình đa giác đã chọn.
- Cho phép save các ảnh vệ tinh ở các tầng zoom từ 16 tới lớn nhất có thể. Chức năng save sẽ bao gồm thông tin meta bản đồ của các hình ảnh. Có thể sử dụng một chuẩn dữ liệu. 

02. Nhiệm vụ thứ hai:
- Tôi muốn dựng một ứng dụng geoServer bằng mã nguồn mở.
- Dữ liệu là các khu đất tôi đã chọn và save thông tin ở phía trên.
- Hệ thống được tối ưu hoá: Đơn giản dễ triển khai + Docker + perfomance tốt  cho dữ liệu ít.

03. Nhiệm vụ thứ ba:
- Làm một dụng web bằng NextJS cho phép load bản đồ từ OSM và geoServer mới dựng ở trên. 
- Có các button tương ứng các vị trí tôi chọn ở nhiệm vụ 01.
- Khi người dùng nhấn button vị trí, thì bàn đồ di chuyển tới vị trí tương ứng. Hiển thị trên bản đồ là bản đồ OSM kèm dữ liệu vệ tinh từ bản đồ geoServer dựng ở nhiệm vụ 02.
