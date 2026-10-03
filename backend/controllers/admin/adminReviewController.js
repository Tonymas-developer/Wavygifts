const Review = require("../../models/Review");
const Product = require("../../models/Product");
const User = require("../../models/User");
const CashbackTransaction = require("../../models/CashbackTransaction");
const Settings = require("../../models/Settings");
const { paginate, buildPageMeta } = require("../../utils/helpers");
const { deleteByUrl } = require("../../utils/images");

exports.list = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const { status = "pending" } = req.query;

    const filter = status === "all" ? {} : { status };

    const [reviews, total] = await Promise.all([
      Review.find(filter).populate("product", "name slug").populate("user", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit),
      Review.countDocuments(filter),
    ]);

    res.render("admin/reviews/list", {
      title: "Reviews",
      reviews,
      meta: buildPageMeta(total, page, limit),
      filters: { status },
    });
  } catch (err) {
    next(err);
  }
};

exports.approve = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.redirect("/admin/reviews");

    review.status = "approved";
    review.moderatedBy = req.admin._id;
    review.moderatedAt = new Date();

    // Award the review-photo cashback if this review includes a photo and
    // hasn't already been paid for one.
    if (review.photo && !review.cashbackAwarded && review.user) {
      const settings = await Settings.getSingleton();
      const amount = settings.cashbackReviewPhotoAmount;

      review.cashbackAwarded = true;
      review.cashbackAmount = amount;

      const user = await User.findById(review.user);
      if (user) {
        user.cashbackBalance += amount;
        await user.save();

        await CashbackTransaction.create({
          user: user._id,
          type: "review_photo",
          amount,
          review: review._id,
          note: "Cashback for photo review",
          expiresAt: new Date(Date.now() + settings.cashbackValidDays * 24 * 60 * 60 * 1000),
        });
      }
    }

    await review.save();

    const product = await Product.findById(review.product);
    if (product) await product.recalculateRating();

    req.flash("success", "Review approved.");
    res.redirect("/admin/reviews");
  } catch (err) {
    next(err);
  }
};

exports.reject = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.redirect("/admin/reviews");

    review.status = "rejected";
    review.moderatedBy = req.admin._id;
    review.moderatedAt = new Date();
    const rejectedPhoto = review.photo;
    review.photo = null; // a rejected review is never shown, so its photo is not kept
    await review.save();
    if (rejectedPhoto) await deleteByUrl(rejectedPhoto);

    req.flash("success", "Review rejected.");
    res.redirect("/admin/reviews");
  } catch (err) {
    next(err);
  }
};
