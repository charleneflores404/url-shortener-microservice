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

// create and save link to db
// const createAndSaveLink = async (url, done) => {
//   // create doc instance using the model
//   const link = new Link({
//     url: url,
//   });

//   link.save((err, newLink) => {
//     if (err) return console.log(err);
//     console.log(newLink);
//     done(null, newLink);
//   });
// };

const createAndSaveLink = async (url) => {
  try {
    // count docs to assign next short_url
    const count = await Link.countDocuments();
    // const link = new Link({ url });
    const link = new Link({
      url,
      short_url: count + 1,
    });

    const newLink = await link.save();
    console.log("Saved link:", newLink);
    return newLink;
  } catch (err) {
    console.error("Error saving link", err);
  }
};

// find doc (link) via its url field
// const findOneLinkByUrl = async (url) => {
//   const linkFound = await Link.findOne({ url });
//   return linkFound ? linkFound._id : null;
// };

// const findOneLinkByUrl = (url, done) => {
//   Link.findOne({ url }, (err, linkFound) => {
//     if (err) return console.log(err);

//     if (!linkFound) {
//       return done(null, null);
//     }

//     console.log(`linkFound with id: ${linkFound._id}`);
//     done(null, linkFound._id);
//   });
// };

const findOneLinkByUrl = async (url) => {
  try {
    const linkFound = await Link.findOne({ url });
    return linkFound ? linkFound.short_url : null;
  } catch (err) {
    console.error("Error finding link", err);
    throw err;
  }
};

// URL Shortener

// app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.urlencoded({ extended: true })); // to access request body

app.post("/api/shorturl", (req, res) => {
  console.log("Request body:", req.body);
  const url = req.body.url;
  const original_url = urlparser.parse(url).hostname;

  dns.lookup(original_url, async (err, address) => {
    if (!address) {
      return res.json({ error: "invalid url" });
    }
    if (err) {
      return res.json({ error: "invalid url" });
    }

    // push valid link to db
    console.log("IP address: %s", address);
    // console.log(original_url);

    // const short_url = findOneLinkByUrl(original_url);
    try {
      let short_url = await findOneLinkByUrl(original_url); // check if url is already in the db
      if (!short_url) {
        // push new entry to db, and get short_url
        const newLink = await createAndSaveLink(original_url);
        short_url = newLink.short_url;
        console.log(`shorturl: ${short_url}`);
      }

      console.log({ original_url, short_url });
      return res.json({ original_url, short_url });
    } catch (e) {
      console.error("Error in POST /api/shorturl:", e);
      res.status(500).json({ error: "invalid url" });
    }
  });
});
