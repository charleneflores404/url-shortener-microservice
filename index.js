require("dotenv").config();
const express = require("express");
const cors = require("cors");
const app = express();

// const bodyParser = require("body-parser");
const urlparser = require("url");
const dns = require("dns");
const mongoose = require("mongoose");

// connect to db
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.log(err));

// create schema
const Schema = mongoose.Schema;

const linkSchema = new Schema({
  url: {
    type: String,
    required: true,
  },
  short_url: {
    type: Number,
    required: true,
  },
});

// create model using schema
const Link = mongoose.model("Link", linkSchema);

// Basic Configuration
const port = process.env.PORT || 3000;

app.use(cors());

app.use("/public", express.static(`${process.cwd()}/public`));

app.get("/", function (req, res) {
  res.sendFile(process.cwd() + "/views/index.html");
});

// Your first API endpoint
app.get("/api/hello", function (req, res) {
  res.json({ greeting: "hello API" });
});

app.listen(port, function () {
  console.log(`Listening on port ${port}`);
});

const createAndSaveLink = async (url) => {
  try {
    // count docs to assign next short_url
    const count = await Link.countDocuments();
    const link = new Link({
      // create entry doc
      url,
      short_url: count + 1,
    });

    const newLink = await link.save(); // save to db
    console.log("Saved link:", newLink);
    return newLink;
  } catch (err) {
    console.error("Error saving link", err);
  }
};

// find doc (link) via its url field
const findOneLinkByUrl = async (url) => {
  try {
    const linkFound = await Link.findOne({ url });
    return linkFound ? linkFound.short_url : null;
  } catch (err) {
    console.error("Error finding link", err);
    throw err;
  }
};

// find doc (link) via its short_url field
const findOneLinkByShortUrl = async (short_url) => {
  console.log("looking for shorturl:", short_url);
  try {
    const linkFound = await Link.findOne({ short_url });
    console.log("linkfound:", linkFound);
    return linkFound ? linkFound.url : null;
  } catch (err) {
    console.error("Error finding short url", err);
    throw err;
  }
};

// URL Shortener

// app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.urlencoded({ extended: true })); // to access request body (bodyParser is deprecated)

app.post("/api/shorturl", (req, res) => {
  const original_url = req.body.url;
  const urlParsed = urlparser.parse(original_url).hostname;

  dns.lookup(urlParsed, async (err, address) => {
    if (!address) {
      return res.json({ error: "invalid url" });
    }
    if (err) {
      return res.json({ error: "invalid url" });
    }

    try {
      let short_url = await findOneLinkByUrl(original_url); // check if url is already in the db
      // push new entry to db, and get short_url
      if (!short_url) {
        const newLink = await createAndSaveLink(original_url);
        short_url = newLink.short_url;
      }

      console.log({ original_url, short_url });
      return res.json({ original_url, short_url });
    } catch (e) {
      console.error("Error in POST /api/shorturl:", e);
      res.status(500).json({ error: "invalid url" });
    }
  });
});

app.get("/api/shorturl/:short_url", async (req, res) => {
  const short_url = parseInt(req.params.short_url);

  if (isNaN(short_url)) {
    return res.json({ error: "short_url not found" });
  }

  try {
    const url = await findOneLinkByShortUrl(short_url); // find from db the one consisting of the short_url
    res.redirect(url); // go to the url corresponding to the short_url
  } catch (e) {
    console.error("Error finding short url", e);
    return res.status(500).json({ error: "server error" });
  }
});
