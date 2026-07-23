# Discord Lucky Spin

Bot quay số may mắn cho một Discord server/channel cố định. Bot dùng Node.js 22,
discord.js v14, TypeScript, Prisma và SQLite.

## Thiết lập

1. Tạo Discord Application và Bot trong Discord Developer Portal.
2. Bật scope `bot` và `applications.commands`, sau đó mời bot với các quyền:
   `View Channel`, `Send Messages`, `Embed Links`, `Read Message History`.
3. Sao chép `.env.example` thành `.env`, điền token và application ID. Guild/channel
   mặc định đã trỏ tới server và kênh yêu cầu.
4. Cài và chuẩn bị database:

   ```bash
   npm install
   npm run prisma:generate
   npm run db:deploy
   npm run commands:register
   ```

5. Chạy development bằng `npm run dev`, hoặc build và chạy production:

   ```bash
   npm run build
   npm start
   ```

Giữ process hoạt động liên tục bằng systemd hoặc một process manager phù hợp.

## Sử dụng

- `/spin create title:<tên> reward:<giải> duration:<phút>`
- Bấm `Join` hoặc `Leave` trên embed.
- Hết thời gian, bot khóa Join/Leave nhưng chưa chọn winner.
- `/spin start` để admin quay sau khi đăng ký đã khóa.
- `/spin reroll` để chọn người chưa từng thắng trong vòng đó.

Các slash command quản trị yêu cầu quyền Discord `Administrator` hoặc `Manage
Server`. Mỗi thời điểm chỉ có một spin đang mở/đã khóa/đang quay trong kênh cấu hình.

## Kiểm tra

```bash
npm run typecheck
npm run lint
npm test
```

Không commit `.env`, file SQLite hoặc Discord token vào Git.
