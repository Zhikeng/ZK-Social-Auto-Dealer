export const publicUser = (u: any) => ({
  id: String(u._id),
  username: u.username,
  firstName: u.firstName,
  lastName: u.lastName,
  avatarColor: u.avatarColor,
  bio: u.bio,
});

export const pretty = (s?: string | null) =>
  (s ?? "").split(/(\s+)/).map((w) => (/\d/.test(w) ? w : w.toLowerCase().replace(/(^|[-(])\w/g, (m) => m.toUpperCase()))).join("");

export const serializePost = (p: any, viewerId?: string) => ({
  id: String(p._id),
  kind: p.kind,
  text: p.text,
  imageUrl: p.imageUrl,
  carId: p.carId ? String(p.carId) : undefined,
  carLabel: p.carLabel,
  carVin: p.carVin,
  checkIn: p.checkIn?.place ? p.checkIn : undefined,
  likeCount: p.likes?.length ?? 0,
  likedByMe: viewerId ? (p.likes ?? []).some((l: any) => String(l) === viewerId) : false,
  commentCount: p.commentCount ?? 0,
  createdAt: p.createdAt,
  author: p.authorId && p.authorId._id ? publicUser(p.authorId) : { id: String(p.authorId) },
});
