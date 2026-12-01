import { ChecklistCategory, ChecklistItem } from '@/types';

export const DEFAULT_CHECKLISTS: Record<ChecklistCategory, ChecklistItem[]> = {
  gate: [
    { id: 'g1', label: 'Barie tự động & Cửa cổng đóng mở nhạy bén', required: true },
    { id: 'g2', label: 'Hệ thống camera soi biển số & màn hình quan sát rõ nét', required: true },
    { id: 'g3', label: 'Sổ giao nhận khách và thẻ khách đầy đủ, nguyên vẹn', required: true },
    { id: 'g4', label: 'Đèn chiếu sáng khu vực cổng đủ tầm quan sát', required: false },
  ],
  door: [
    { id: 'd1', label: 'Khóa cửa cơ & Khóa từ điện tử chốt an toàn', required: true },
    { id: 'd2', label: 'Cửa kính không nứt vỡ, tay nắm chắc chắn', required: true },
    { id: 'd3', label: 'Không có dấu hiệu cạy phá hoặc tác động ngoại lực lạ', required: true },
    { id: 'd4', label: 'Hệ thống điều hòa / ánh sáng phòng đã tắt sau giờ làm', required: false },
  ],
  parking: [
    { id: 'p1', label: 'Phương tiện xếp đúng vạch kẻ ô, không chắn lối thoát hiểm', required: true },
    { id: 'p2', label: 'Hệ thống quạt hút gió tầng hầm vận hành bình thường', required: true },
    { id: 'p3', label: 'Không có hiện tượng rò rỉ xăng dầu hoặc khói bất thường', required: true },
    { id: 'p4', label: 'Đèn exit chỉ dẫn lối thoát nạn sáng rõ', required: true },
  ],
  hallway: [
    { id: 'h1', label: 'Cửa chống cháy tự động đóng kín, không bị chèn vật cản', required: true },
    { id: 'h2', label: 'Đèn chiếu sáng sự cố và biển chỉ dẫn Exit hoạt động tốt', required: true },
    { id: 'h3', label: 'Lối đi thông thoáng, không chứa đồ đạc hàng hóa bừa bãi', required: true },
    { id: 'h4', label: 'Camera góc hành lang không bị che khuất tầm nhìn', required: false },
  ],
  equipment: [
    { id: 'e1', label: 'Cửa phòng thiết bị/trạm điện luôn khóa chặt, biển cảnh báo rõ', required: true },
    { id: 'e2', label: 'Nhiệt độ phòng mát theo tiêu chuẩn (điều hòa server chạy)', required: true },
    { id: 'e3', label: 'Đồng hồ điện áp/áp suất hiển thị trong giới hạn an toàn', required: true },
    { id: 'e4', label: 'Không có tiếng rít lạ, tia lửa hoặc mùi khét', required: true },
  ],
  fire_safety: [
    { id: 'f1', label: 'Đồng hồ áp lực máy bơm PCCC đạt chuẩn quy định (8-10 bar)', required: true },
    { id: 'f2', label: 'Bình cứu hỏa CO2/Foam còn chì niêm phong, kim chỉ vùng xanh', required: true },
    { id: 'f3', label: 'Cuộn vòi lăng phun đặt ngay ngắn, không bị mục gãy', required: true },
    { id: 'f4', label: 'Tủ trung tâm báo cháy không hiển thị lỗi (Zone Trouble)', required: true },
    { id: 'f5', label: 'Hệ thống nguồn dự phòng (UPS/Ắc quy) sẵn sàng', required: false },
  ],
};

export const CHECKLIST_TITLES: Record<ChecklistCategory, string> = {
  gate: 'Kiểm tra Cổng kiểm soát & Barrier',
  door: 'Kiểm tra Cửa phòng & Khóa an toàn',
  parking: 'Kiểm tra Bãi giữ xe & Tầng hầm',
  hallway: 'Kiểm tra Hành lang & Lối thoát hiểm',
  equipment: 'Kiểm tra Phòng kỹ thuật & Trạm điện',
  fire_safety: 'Kiểm tra Thiết bị PCCC & Bơm cứu hỏa',
};
