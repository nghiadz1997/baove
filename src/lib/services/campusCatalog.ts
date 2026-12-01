export interface CampusZoneCatalogItem {
  facilityId: string;
  facilityName: string;
  address: string;
  zones: string[];
}

export const NSG_CAMPUS_CATALOG: CampusZoneCatalogItem[] = [
  {
    facilityId: 'FAC-CS1',
    facilityName: 'Cơ sở 1: Trụ sở chính – 47 Cao Lỗ',
    address: '47 Cao Lỗ, Phường 4, Quận 8, TP.HCM',
    zones: [
      'Cổng chính đường Cao Lỗ & Bốt trực',
      'Tòa nhà Hiệu bộ & Giảng đường A',
      'Khu Giảng đường B & Phòng máy',
      'Khu Xưởng Thực Hành & Thí nghiệm',
      'Hội trường & Thư viện',
      'Bãi đỗ xe CB-GV & Sinh viên',
      'Trạm máy bơm PCCC & Trạm biến áp',
    ],
  },
  {
    facilityId: 'FAC-CS2',
    facilityName: 'Cơ sở 2: Phân hiệu Cơ khí – 1022 Tạ Quang Bửu',
    address: '1022 Tạ Quang Bửu, Phường 6, Quận 8, TP.HCM',
    zones: [
      'Cổng bảo vệ Tạ Quang Bửu',
      'Xưởng Cơ khí – Hàn – CNC',
      'Khu Phòng học lý thuyết',
      'Kho vật tư & Thiết bị cơ khí',
      'Sân bãi & Nhà xe',
      'Khu vực tủ điện & PCCC',
    ],
  },
  {
    facilityId: 'FAC-CS3',
    facilityName: 'Cơ sở 3: Phân hiệu Thẩm mỹ – 89–91 Bùi Minh Trực',
    address: '89–91 Bùi Minh Trực, Phường 5, Quận 8, TP.HCM',
    zones: [
      'Cổng chính Bùi Minh Trực',
      'Sảnh tiếp đón & Lễ tân',
      'Khu Phòng thực hành Thẩm mỹ – Spa – Tóc',
      'Hành lang các tầng & Cầu thang thoát hiểm',
      'Bãi giữ xe & Khu PCCC',
    ],
  },
  {
    facilityId: 'FAC-CS4',
    facilityName: 'Cơ sở 4',
    address: 'Khu vực Cơ sở 4 – CĐ Bách Khoa Nam Sài Gòn',
    zones: [
      'Cổng kiểm soát ra vào Cơ sở 4',
      'Khu Giảng đường & Phòng thực hành',
      'Nhà xe & Sân nội bộ',
      'Phòng kỹ thuật điện – nước & PCCC',
    ],
  },
  {
    facilityId: 'FAC-CS5',
    facilityName: 'Cơ sở 5',
    address: 'Khu vực Cơ sở 5 – CĐ Bách Khoa Nam Sài Gòn',
    zones: [
      'Cổng chính Cơ sở 5',
      'Khu Văn phòng & Phòng học',
      'Bãi xe & Kho thiết bị',
      'Hành lang thoát hiểm & Trạm PCCC',
    ],
  },
  {
    facilityId: 'FAC-CS6',
    facilityName: 'Cơ sở 6',
    address: 'Khu vực Cơ sở 6 – CĐ Bách Khoa Nam Sài Gòn',
    zones: [
      'Cổng chính Cơ sở 6',
      'Khu Phòng học & Xưởng chuyên môn',
      'Khuôn viên sân bãi & Nhà xe',
      'Khu kỹ thuật & PCCC',
    ],
  },
  {
    facilityId: 'FAC-CS7',
    facilityName: 'Cơ sở 7',
    address: 'Khu vực Cơ sở 7 – CĐ Bách Khoa Nam Sài Gòn',
    zones: [
      'Cổng kiểm soát Cơ sở 7',
      'Nhà trực & Khu lưu trú bảo vệ',
      'Khu Giảng đường & Kho bãi',
      'Điểm kiểm tra PCCC & Vành đai',
    ],
  },
];

export const FLOOR_OPTIONS = [
  'Mặt bằng sân / Ngoài trời',
  'Tầng hầm B1',
  'Tầng 1 (Trệt)',
  'Tầng 2',
  'Tầng 3',
  'Tầng 4',
  'Tầng 5',
  'Sân thượng / Mái',
];
