import type { members as en } from "@/client/i18n/messages/en/members";

// Workspace members — the members page, invite flow, and the invitation
// acceptance page a new teammate lands on.
export const members: Record<keyof typeof en, string> = {
  "members.title": "Thành viên",
  "members.subtitle":
    "Mời đồng đội vào workspace và quản lý quyền truy cập của họ.",
  "members.hostedOnly": "Quản lý thành viên chỉ có ở gói hosted.",
  "members.noAccess":
    "Chỉ chủ sở hữu và quản trị viên mới quản lý được thành viên.",
  "members.you": "Bạn",

  "members.invite.title": "Mời đồng đội",
  "members.invite.emailLabel": "Địa chỉ email",
  "members.invite.roleLabel": "Vai trò",
  "members.invite.submit": "Mời",
  "members.invite.sent": "Đã gửi lời mời.",
  "members.invite.error": "Không thể gửi lời mời đó.",
  "members.invite.cancelError": "Không thể huỷ lời mời đó.",
  "members.invite.alreadyPending":
    "Địa chỉ này đã có lời mời đang chờ. Hãy huỷ lời mời đó trước nếu muốn đổi vai trò hoặc dự án.",

  "members.org.title": "Tên workspace",
  "members.org.save": "Lưu",
  "members.org.saved": "Đã đổi tên workspace.",
  "members.org.error": "Không thể đổi tên workspace.",

  "members.access.label": "Dự án",
  "members.access.all": "Tất cả dự án",
  "members.access.selected": "Chỉ các dự án được chọn",
  "members.access.count": "{count, plural, other {# dự án}}",
  "members.access.none": "Workspace này chưa có dự án nào.",
  "members.access.pickOne": "Hãy chọn ít nhất một dự án.",
  "members.access.adminNote": "Quản trị viên được mở mọi dự án.",
  "members.access.edit": "Sửa quyền truy cập dự án",
  "members.access.save": "Lưu quyền truy cập",
  "members.access.cancel": "Huỷ",
  "members.access.saved": "Đã cập nhật quyền truy cập dự án.",
  "members.access.error": "Không thể cập nhật quyền truy cập dự án.",

  "members.transfer.label": "Chuyển quyền sở hữu",
  "members.transfer.confirm":
    "Chuyển quyền sở hữu workspace này cho {email}? Bạn sẽ ở lại với vai trò quản trị viên.",
  "members.transfer.done": "Đã chuyển quyền sở hữu.",
  "members.transfer.error": "Không thể chuyển quyền sở hữu.",

  "members.actions": "Thao tác khác",
  "members.list.title": "Thành viên",
  "members.list.error": "Không thể tải danh sách thành viên.",

  "members.role.owner": "Chủ sở hữu",
  "members.role.admin": "Quản trị viên",
  "members.role.editor": "Biên tập",
  "members.role.viewer": "Chỉ xem",
  "members.role.change": "Đổi vai trò",
  "members.role.error": "Không thể đổi vai trò đó.",

  "members.remove.label": "Xoá thành viên",
  "members.remove.confirm":
    "{email} sẽ mất quyền truy cập workspace này ngay lập tức. Bạn có thể mời lại sau.",
  "members.remove.done": "Đã xoá thành viên.",
  "members.remove.error": "Không thể xoá thành viên đó.",

  "members.invites.title": "Lời mời đang chờ",
  "members.invites.empty": "Không có lời mời đang chờ.",
  "members.invites.error": "Không thể tải danh sách lời mời.",
  "members.invites.cancel": "Huỷ",
  "members.invites.expired": "Hết hạn",

  "invite.title": "Lời mời vào workspace",
  "invite.body": "Bạn được mời tham gia {organization}.",
  "invite.aWorkspace": "một workspace",
  "invite.accept": "Chấp nhận",
  "invite.decline": "Từ chối",
  "invite.accepted": "Đã chấp nhận lời mời.",
  "invite.acceptError": "Không thể chấp nhận lời mời đó.",
  "invite.declineError": "Không thể từ chối lời mời đó.",
  "invite.unavailable": "Lời mời này không còn khả dụng.",
};
