/** Legal disclosure dialog for Terms of Use and Privacy Policy (Decree 13/2023/ND-CP). */
export default function AuthLegalModal({ legalModal, onClose }) {
  if (!legalModal) return null

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-legal-modal-title"
      onClick={onClose}
    >
      <div className="auth-modal" onClick={(event) => event.stopPropagation()}>
        <div className="auth-modal__head">
          <h3 id="auth-legal-modal-title">
            {legalModal === 'terms' ? 'Điều khoản sử dụng' : 'Chính sách bảo mật dữ liệu (NĐ 13/2023/NĐ-CP)'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Đóng" className="auth-modal__close">
            Đóng
          </button>
        </div>
        <div className="auth-modal__body">
          {legalModal === 'terms' ? (
            <>
              <p>
                Northstar Finance Lab cung cấp công cụ học tập, thực hành đọc báo cáo tài chính (BCTC) và mô phỏng kịch bản phục vụ mục đích giáo dục.
              </p>
              <p>
                Nền tảng không cung cấp tư vấn đầu tư chứng khoán cá nhân hóa, không khuyến nghị mua/bán cụ thể và không thay thế quyết định tự chịu trách nhiệm của người dùng.
              </p>
            </>
          ) : (
            <>
              <p>
                Chúng tôi thu thập họ tên, email và dữ liệu tiến độ học tập để vận hành tài khoản và lưu workbook thực hành theo đúng mục đích đã thông báo.
              </p>
              <p>
                Theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân, bạn có quyền truy cập, chỉnh sửa hoặc yêu cầu xóa dữ liệu tài khoản bất kỳ lúc nào.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
