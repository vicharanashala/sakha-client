db.users.insertOne({
  email: "demo@gmail.com",
  username: "demo",
  name: "Demo User",
  emailVerified: true,
  provider: "local"
});
print("User inserted. Total users: " + db.users.countDocuments());
db.users.find({email: "demo@gmail.com"}).forEach(doc => print(JSON.stringify(doc)));
