db.users.insertOne({
  email: "fresh@gmail.com",
  username: "freshuser",
  name: "Fresh User",
  emailVerified: true,
  provider: "local",
  password: "$2a$10$02S7lEpB1ZtyL9xHn1PVb.Ng35aEv.ur0yj020AFiuwuRbXgzWof.",
  createdAt: new Date(),
  updatedAt: new Date()
});
const doc = db.users.findOne({email: "fresh@gmail.com"});
print("✅ User created: " + (doc ? doc.email : "Failed"));
