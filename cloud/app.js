          });
        }
        const result = await api("post", values);
        $("#modal").close();
        await refresh();
        go("post", null, result.id);
      },
    );
  });
}
function vipPage() {
  const user = state.user;
  const benefits = [
    [
      "Huy hiệu VIP",
      "Hiển thị cạnh tên của thành viên VIP trên hồ sơ, bài viết và bình luận.",
    ],
    [
      "Khu thảo luận và tài nguyên riêng",
      "Mở các chủ đề và tài liệu dành cho thành viên VIP.",
    ],
    ["Góp ý dự án", "Đăng dự án MMO trong khu VIP để nhận phản hồi."],
    [
      "Tệp đính kèm đến 1 MB",
      "Chia sẻ tài liệu dung lượng lớn hơn khi đăng chủ đề.",
    ],
    ["Tùy chỉnh hồ sơ", "Chọn màu ảnh bìa và đặt chữ ký cá nhân."],
    ["Ẩn quảng cáo", "Duyệt diễn đàn mà không hiển thị quảng cáo tài trợ."],
  ];
  const plans = [
    [30, 99000, "Dùng thử quyền lợi trong một tháng."],
    [365, 799000, "Sử dụng quyền lợi trọn một năm."],
  ];
  return (
    '<section class="box vip-page" aria-labelledby="vip-title"><div class="vip-intro"><div class="vip-label">BOOMDIGITAL / VIP</div><h2 id="vip-title">Thành viên VIP</h2><p>Cả hai gói có cùng quyền lợi. Chọn kỳ hạn phù hợp với bạn.</p>' +
    (user
      ? '<div class="vip-status"><span>' +
        (user.vip
          ? "VIP có hiệu lực đến <strong>" + date(user.until) + "</strong>"
          : "Gói của bạn: <strong>Thành viên thường</strong>") +
        '</span><button class="link" data-view="profile">VIP của tôi ↗</button></div>'
      : "") +
    '</div><div class="vip-details"><h3>Chọn kỳ hạn</h3><div class="plans">' +
    plans
      .map(
        ([days, price, description]) =>
          '<article class="plan' +
          (days === 365 ? " plan-year" : "") +
          '"><h4>' +
          days +
          ' ngày</h4><div class="plan-price">' +
          money(price) +
          "</div><p>" +
          description +
          '</p><button class="' +
          (days === 365 ? "primary" : "") +
          '" data-buy="' +
          days +
          '">' +
