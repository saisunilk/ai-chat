import jwt from "jsonwebtoken";

const authMiddleware = (req, res, next) => {
  // Your implementation
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Access denied. Token required.",
    });
  }
  const token = authHeader?.split(" ")[1];
  try{
    const user = jwt.verify(token,process.env.JWT_SECRET);
    req.user = user;
    next();
  }
  catch{
    res.status(401).send("unauthorized")
  }
};

export default authMiddleware;
