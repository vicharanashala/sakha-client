// Hash password "password123" using bcrypt at cost 10
const bcryptHash = "$2a$10$02S7lEpB1ZtyL9xHn1PVb.Ng35aEv.ur0yj020AFiuwuRbXgzWof.";

db.users.updateOne(
  { email: "demo@gmail.com" },
  { 
    $set: { 
      password: bcryptHash,
      // Add other fields that might be needed
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  }
);

// Verify updated user
const doc = db.users.findOne({email: "demo@gmail.com"});
if (doc) {
  print("✅ User updated successfully");
  print("Email: " + doc.email);
  print("Has password: " + (doc.password ? "yes" : "no"));
}
