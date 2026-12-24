export default async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).send({ message: "Only GET and HEAD requests allowed" });
    return;
  }
  res.status(200).json({ message: "OK" });
};
